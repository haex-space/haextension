/** The one game that runs (FR-018): loading, the loop in the page, ending. */
import { createInput } from "~/lib/input";
import { createEngineLoader, fetchBytes, putGameFiles, readFile, unpack, type Factory } from "~/lib/engine/load";
import { createRun, type Run, type RunState } from "~/lib/engine/loop";
import { startProblem, type StartProblem } from "~/lib/engine/messages";
import { createSound, type Sound } from "~/lib/engine/sound";
import type { GameFiles } from "~/lib/library";
import type { Shape } from "~/lib/screen";
import type { SoundSettings } from "~/lib/settings";

export type EngineState = "idle" | "loading" | RunState;

const engineUrl = (file: string) => new URL(`engine/${file}`, document.baseURI).href;

const instance = createEngineLoader(
  async () => ((await import(/* @vite-ignore */ engineUrl("player.mjs"))) as { default: Factory }).default,
  async () => unpack(await fetchBytes(engineUrl("player.wasm.gz"))),
);

const state = ref<EngineState>("idle");
const problem = shallowRef<StartProblem | null>(null);
const fps = ref(0);
const shape = shallowRef<Shape | null>(null);
const input = createInput();

let run: Run | null = null;
let sound: Sound | null = null;
/** Counts the loads, so a load that was ended finds out. */
let latest = 0;

const unknownProblem = (error: unknown): StartProblem => ({ kind: "unknown", text: error instanceof Error ? error.message : String(error) });

function draw(canvas: HTMLCanvasElement, picture: { width: number; height: number; pixels: Uint8Array }) {
  if (canvas.width !== picture.width || canvas.height !== picture.height) {
    canvas.width = picture.width;
    canvas.height = picture.height;
  }
  const data = new ImageData(new Uint8ClampedArray(picture.pixels), picture.width, picture.height);
  canvas.getContext("2d")!.putImageData(data, 0, 0);
}

/** The frame gets no time to save when it is closed, so haex-vault is asked to ask first. */
const guard = (event: BeforeUnloadEvent) => event.preventDefault();
const onBlur = () => run?.pause("page");
const onFocus = () => run?.pageReturned();
/** A page that is visible again may still be without the focus. */
const onHidden = () => (document.hidden ? onBlur() : document.hasFocus() && onFocus());

function listen(on: boolean) {
  const change = on ? "addEventListener" : "removeEventListener";
  window[change]("beforeunload", guard as EventListener);
  window[change]("blur", onBlur);
  window[change]("focus", onFocus);
  document[change]("visibilitychange", onHidden);
}

export function useEngine() {
  const haexVault = useHaexVaultStore();

  /**
   * Loads a game; it is paused afterwards until `resume`. `context` is the audio context the
   * caller unlocked with the person's action.
   */
  async function loadAsync(name: string, files: GameFiles, canvas: HTMLCanvasElement, context: AudioContext, settings: SoundSettings) {
    if (state.value === "loading") return;
    end();
    const load = ++latest;
    state.value = "loading";
    problem.value = null;
    try {
      const player = await instance();
      if (load !== latest) return;
      const path = await putGameFiles(player, name, files, (source) => readFile(source, haexVault.client.filesystem));
      if (load !== latest) return;
      const loaded = player.load(path);
      problem.value = startProblem(player.message(), loaded);
      if (!loaded) {
        state.value = "failed";
        return;
      }
      shape.value = { aspect: player.aspect(), rotation: player.rotation() };
      sound = createSound(context, settings);
      run = createRun(player, sound, input, {
        draw: (picture) => {
          draw(canvas, picture);
          fps.value = run!.fps();
        },
        requestFrame: (callback) => requestAnimationFrame(callback),
        cancelFrame: (handle) => cancelAnimationFrame(handle),
        changed: (next, error) => {
          state.value = next;
          if (next === "failed") problem.value = unknownProblem(error);
          if (next === "ended" || next === "failed") listen(false);
        },
      });
      state.value = "paused";
      listen(true);
    } catch (error) {
      if (load !== latest) return;
      console.error("[haex-arcade] The game did not start:", error);
      problem.value = unknownProblem(error);
      state.value = "failed";
    }
  }

  function end() {
    if (state.value === "loading") {
      latest++;
      state.value = "idle";
    }
    run?.end();
    sound?.close();
    run = null;
    sound = null;
  }

  return {
    state: readonly(state),
    problem: shallowReadonly(problem),
    fps: readonly(fps),
    shape: shallowReadonly(shape),
    input,
    loadAsync,
    resume: () => run?.start(),
    pause: () => run?.pause("person"),
    restart: () => run?.restart(),
    noticeOver: () => run?.noticeOver() ?? false,
    setSound: (settings: SoundSettings) => sound?.set(settings),
    end,
  };
}
