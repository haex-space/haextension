/** The one game that runs (FR-018): loading, the loop in the page, what it saves, ending. */
import { createCombinations, type PadCommand } from "~/lib/combinations";
import type { PadRead } from "~/lib/gamepads";
import { createInput } from "~/lib/input";
import { ACTIONS, controlNames, PAD_OF, type Action, type Layout } from "~/lib/layout";
import { createEngineLoader, fetchBytes, putGameFiles, readFile, unpack, type Factory } from "~/lib/engine/load";
import { createRun, type Run, type RunState } from "~/lib/engine/loop";
import { startProblem, type StartProblem } from "~/lib/engine/messages";
import { createGameData, type GameData, type GameDataKind } from "~/lib/engine/gameData";
import type { Player } from "~/lib/engine/player";
import { createSound, type Sound } from "~/lib/engine/sound";
import { controlId } from "~/lib/pad";
import type { GameFiles } from "~/lib/library";
import type { Shape } from "~/lib/screen";
import type { SoundSettings } from "~/lib/settings";
import { AUTO_SLOT, packState, StateTooLargeError, type Slot } from "~/lib/states";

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
/** The names the loaded game gives its controls. */
const controls = shallowRef(controlNames(""));
const input = createInput();
/** Whether the game has saved states; null until its first frame ran. */
const hasStates = ref<boolean | null>(null);
/** A state waits for the end of the start-up notice. */
const waiting = ref(false);
/** The start-up notice is over, so a state taken now is one of the game. */
const canSave = ref(false);
/** The automatic state did not fit; the game was dropped and nothing saved. */
const continueFailed = ref(false);
export interface SaveProblem {
  /** Name of the game that is not saved, which can be the one played before. */
  game: string;
  reason: "tooLarge" | "failed";
}

/** What is not saved by itself, by game and kind; an entry goes once the same thing is saved. */
const unsaved = shallowRef<ReadonlyMap<string, SaveProblem>>(new Map());
/** One per game, the first of each. */
const saveProblems = computed(() => [...unsaved.value.values()].filter((problem, index, all) => all.findIndex(({ game }) => game === problem.game) === index));

function noteSaved(game: string, kind: string, error?: unknown) {
  const what = `${game}: ${kind}`;
  const next = new Map(unsaved.value);
  next.delete(what);
  if (error) {
    console.error(`[haex-arcade] Not saved, ${what}:`, error);
    next.set(what, { game, reason: error instanceof StateTooLargeError ? "tooLarge" : "failed" });
  }
  unsaved.value = next;
}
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

/** What is needed to save the loaded game. */
let loaded: { name: string; player: Player; canvas: HTMLCanvasElement; data: GameData; autoFrames: number; checkedAt: number } | null = null;
/** The writes to the vault, one after the other, so an older one never replaces a newer one. */
let writes: Promise<unknown> = Promise.resolve();
const HI_CHECK_MS = 1000;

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

const png = (canvas: HTMLCanvasElement) =>
  new Promise<Uint8Array>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? blob.arrayBuffer().then((bytes) => resolve(new Uint8Array(bytes)), reject) : reject(new Error("The picture cannot be saved."))), "image/png"),
  );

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
  const states = useStatesStore();
  const gameData = useGameDataStore();

  function writeAsync(write: () => Promise<void>): Promise<void> {
    const done = writes.then(write);
    writes = done.catch(() => {});
    return done;
  }

  /** Takes the state of this moment; it is packed and written afterwards. False if there is none to take. Never throws. */
  function takeState(slot: Slot): Promise<void> | false {
    if (!loaded || !run?.canSave()) return false;
    let state: Uint8Array<ArrayBuffer> | null;
    try {
      state = loaded.player.save();
    } catch (error) {
      return Promise.reject(error);
    }
    if (!state) return false;
    const { name, canvas } = loaded;
    const parts = Promise.all([packState(state), png(canvas)]);
    parts.catch(() => {});
    return writeAsync(async () => states.saveAsync(name, slot, ...(await parts)));
  }

  /** Only if the game has run since the last time (FR-020). */
  function saveAuto() {
    if (!loaded || !run || run.frames() === loaded.autoFrames) return;
    const game = loaded;
    const saving = takeState(AUTO_SLOT);
    if (!saving) return;
    game.autoFrames = run.frames();
    saving.then(
      () => noteSaved(game.name, "state"),
      (error: unknown) => {
        noteSaved(game.name, "state", error);
        // The next pause or the end tries again.
        game.autoFrames = -1;
      },
    );
  }

  function saveGameData(kinds?: GameDataKind[]) {
    if (!loaded) return;
    const { name, data } = loaded;
    for (const [kind, bytes] of data.changed(kinds)) {
      writeAsync(() => gameData.saveAsync(name, kind, bytes)).then(
        () => noteSaved(name, kind),
        (error: unknown) => {
          noteSaved(name, kind, error);
          data.forget(kind);
        },
      );
    }
  }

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
    hasStates.value = null;
    waiting.value = canSave.value = false;
    continueFailed.value = false;
    unsaved.value = new Map();
    try {
      const player = await instance();
      // What the last game saved belongs to what is read now.
      await writes;
      // The states are shown for one game at a time, so an ended load must not switch them back.
      if (load !== latest) return;
      const [stored] = await Promise.all([gameData.readAsync(name), states.loadAsync(name)]);
      if (load !== latest) return;
      const path = await putGameFiles(player, name, files, (source) => readFile(source, haexVault.client.filesystem));
      if (load !== latest) return;
      const data = createGameData(player, name, stored);
      const starts = player.load(path);
      problem.value = startProblem(player.message(), starts);
      if (!starts) {
        state.value = "failed";
        return;
      }
      shape.value = { aspect: player.aspect(), rotation: player.rotation() };
      controls.value = controlNames(player.controls());
      loaded = { name, player, canvas, data, autoFrames: 0, checkedAt: 0 };
      sound = createSound(context, settings);
      run = createRun(player, sound, input, {
        draw: (picture) => {
          draw(canvas, picture);
          fps.value = run!.fps();
          waiting.value = run!.waiting();
          canSave.value = run!.canSave();
          hasStates.value ??= player.stateSize() > 0;
          const now = performance.now();
          if (now - loaded!.checkedAt < HI_CHECK_MS) return;
          loaded!.checkedAt = now;
          saveGameData(["hi"]);
        },
        requestFrame: (callback) => requestAnimationFrame(callback),
        cancelFrame: (handle) => cancelAnimationFrame(handle),
        changed: (next, error) => {
          state.value = next;
          if (next === "failed") problem.value = unknownProblem(error);
          if (next === "paused") {
            saveAuto();
            saveGameData(["hi"]);
          }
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
  function readPads(pads: Omit<PadRead, "axes">[], layout: Layout): PadCommand[] {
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
          const control = layout[PAD_OF[player]][action];
          const down = (control !== null && seen.has(controlId(control))) || (stick !== undefined && seen.has(stick));
          input[down ? "press" : "release"](player, action, `pad:${index}`);
        }
      }
      return commands;
    });
  }

  /**
   * Goes on from a packed state after the start-up notice. The answer comes with the frame that
   * loaded it, or never if the game is restarted or ended before. `ready` is asked right before
   * the state is handed over; false drops it.
   */
  async function restoreAsync(packed: Uint8Array<ArrayBuffer>, ready: () => boolean = () => true): Promise<boolean> {
    const target = run;
    // Damaged data counts like a state the core refuses.
    const bytes = await unpack(packed).catch(() => null);
    if (!bytes || !target || target !== run || !ready()) return false;
    waiting.value = true;
    // No frame is drawn while paused, which would tell.
    canSave.value = false;
    return new Promise((resolve) =>
      target.restore(bytes, (ok) => {
        if (ok) input.mayHoldCoins();
        resolve(ok);
      }),
    );
  }

  /** Like `restoreAsync` for a game that starts; if it fails, the game is dropped without saving. */
  async function continueAsync(packed: Uint8Array<ArrayBuffer>) {
    const target = run;
    if ((await restoreAsync(packed)) || target !== run) return;
    loaded = null;
    end();
    continueFailed.value = true;
  }

  /** What is to be saved is taken at once; the writes go on, and the next game waits for them. */
  function end() {
    if (state.value === "loading") {
      latest++;
      state.value = "idle";
    }
    forgetPads();
    saveAuto();
    run?.end();
    if (run?.state() === "ended") saveGameData();
    sound?.close();
    loaded = null;
    waiting.value = canSave.value = false;
    run = null;
    sound = null;
  }

  return {
    state: readonly(state),
    problem: shallowReadonly(problem),
    fps: readonly(fps),
    shape: shallowReadonly(shape),
    controls: shallowReadonly(controls),
    hasStates: readonly(hasStates),
    waiting: readonly(waiting),
    canSave: readonly(canSave),
    continueFailed: readonly(continueFailed),
    saveProblems,
    /** Runs after everything saved before it. */
    writeAsync,
    input,
    loadAsync,
    readPads,
    resume: () => {
      forgetPads();
      run?.start();
      // The page can have gone away while a state was read.
      if (document.hidden || !document.hasFocus()) run?.pause("page");
    },
    pause: () => run?.pause("person"),
    restart: () => {
      run?.restart();
      waiting.value = false;
    },
    takeState,
    restoreAsync,
    continueAsync,
    setSound: (settings: SoundSettings) => sound?.set(settings),
    end,
  };
}
