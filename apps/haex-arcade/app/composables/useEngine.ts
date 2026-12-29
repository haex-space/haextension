/** The one game that runs (FR-018): loading, the loop in the page, ending. */
import { createCombinations, type PadCommand } from "~/lib/combinations";
import type { PadRead } from "~/lib/gamepads";
import { createInput } from "~/lib/input";
import { ACTIONS, type Action, type Layout } from "~/lib/layout";
import { createEngineLoader, fetchBytes, putGameFiles, readFile, unpack, type Factory } from "~/lib/engine/load";
import { createRun, type Run, type RunState } from "~/lib/engine/loop";
import { startProblem, type StartProblem } from "~/lib/engine/messages";
import { createSound, type Sound } from "~/lib/engine/sound";
import { controlId } from "~/lib/pad";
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
/** By gamepad index, what each one did in the game. */
const combinations = new Map<number, { id: string; reader: ReturnType<typeof createCombinations> }>();
/** The left stick moves whatever the layout says. */
const STICK: Partial<Record<Action, string>> = { left: "a0-", right: "a0+", up: "a1-", down: "a1+" };

/** Releases what a gamepad holds and forgets its half of a combination. */
function forgetPad(index: number) {
  combinations.delete(index);
  ACTIONS.forEach((action) => ([0, 1] as const).forEach((player) => input.release(player, action, `pad:${index}`)));
}

/** After a pause or in another game, a held Select must not count as released. */
const forgetPads = () => [...combinations.keys()].forEach(forgetPad);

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
const onBlur = () => {
  forgetPads();
  run?.pause("page");
};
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

  /** Hands the gamepads to the running game and says which combinations were pressed. */
  function readPads(pads: PadRead[], layout: Layout): PadCommand[] {
    for (const [index, { id }] of combinations) {
      if (!pads.some((pad) => pad.index === index && pad.id === id)) forgetPad(index);
    }
    return pads.flatMap(({ index, id, player, controls }) => {
      let known = combinations.get(index);
      if (!known) combinations.set(index, (known = { id, reader: createCombinations() }));
      const { seen, commands } = known.reader.read(controls);
      if (player !== null && state.value === "running") {
        for (const action of ACTIONS) {
          const stick = STICK[action];
          const down = seen.has(controlId(layout.pad[action])) || (stick !== undefined && seen.has(stick));
          input[down ? "press" : "release"](player, action, `pad:${index}`);
        }
      }
      return commands;
    });
  }

  function end() {
    if (state.value === "loading") {
      latest++;
      state.value = "idle";
    }
    forgetPads();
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
    readPads,
    resume: () => {
      forgetPads();
      run?.start();
    },
    pause: () => run?.pause("person"),
    restart: () => run?.restart(),
    noticeOver: () => run?.noticeOver() ?? false,
    setSound: (settings: SoundSettings) => sound?.set(settings),
    end,
  };
}
