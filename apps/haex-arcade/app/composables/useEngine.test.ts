import { beforeEach, describe, expect, it, vi } from "vitest";
import { computed, readonly, ref, shallowReadonly, shallowRef } from "vue";

const player = {
  fps: () => 60, rate: () => 48000, frame: vi.fn(), press: vi.fn(), reset: vi.fn(), unload: vi.fn(),
  sound: () => new Int16Array(0), picture: () => ({ width: 1, height: 1, pixels: new Uint8Array(4) }),
  stateSize: () => 4, save: vi.fn(() => new Uint8Array([1, 2, 3, 4])), restore: vi.fn(() => true),
  read: vi.fn((_: string): Uint8Array | null => null), write: vi.fn(),
  load: vi.fn(() => true), message: () => "", controls: () => "0\t0\tFire", aspect: () => 0.75, rotation: () => 1,
};
let reading: (() => void)[] = [];
let frame: ((now: number) => void) | null = null;
const listeners = vi.fn();
let onVisibility: () => void;
let focused = true;

vi.mock("~/lib/engine/load", () => ({
  createEngineLoader: () => async () => player,
  unpack: async (bytes: Uint8Array) => bytes,
  putGameFiles: () => new Promise<string>((done) => reading.push(() => done("/roms/a.zip"))),
}));
vi.mock("~/lib/engine/sound", () => ({ createSound: () => ({ set: () => 0, push: () => {}, silence: () => {}, close: () => {} }) }));

for (const [name, value] of Object.entries({ computed, ref, shallowRef, readonly, shallowReadonly })) vi.stubGlobal(name, value);
vi.stubGlobal("useHaexVaultStore", () => ({}));
const states = { loadAsync: vi.fn(async () => {}), saveAsync: vi.fn(async (..._: unknown[]) => {}) };
const gameData = { readAsync: vi.fn(async () => new Map()), saveAsync: vi.fn(async (..._: unknown[]) => {}) };
vi.stubGlobal("useStatesStore", () => states);
vi.stubGlobal("useGameDataStore", () => gameData);
vi.stubGlobal("ImageData", vi.fn());
vi.stubGlobal("window", { addEventListener: listeners, removeEventListener: () => {} });
const page = {
  hidden: false,
  baseURI: "http://x/",
  hasFocus: () => focused,
  addEventListener: (_: string, listener: () => void) => (onVisibility = listener),
  removeEventListener: () => {},
};
vi.stubGlobal("document", page);
vi.stubGlobal("requestAnimationFrame", (callback: (now: number) => void) => ((frame = callback), 1));
vi.stubGlobal("cancelAnimationFrame", () => (frame = null));

const { useEngine } = await import("./useEngine");
const { DEFAULT_LAYOUT, layoutInEffect, LIBRETRO_ID } = await import("~/lib/layout");
const canvas = { getContext: () => ({ putImageData: () => {} }), toBlob: (done: (blob: Blob) => void) => done(new Blob(["png"])) };
const load = (engine: ReturnType<typeof useEngine>) =>
  engine.loadAsync("a", {} as never, canvas as never, {} as never, { volume: 1, muted: false });
const read = async () => {
  await vi.waitFor(() => expect(reading.length).toBeGreaterThan(0));
  reading.shift()!();
};

describe("useEngine", () => {
  beforeEach(() => {
    useEngine().end();
    reading = [];
    listeners.mockClear();
    vi.clearAllMocks();
  });

  /** A loaded game that has run for the given frames. */
  async function running(frames: number, start?: (engine: ReturnType<typeof useEngine>) => void) {
    const engine = useEngine();
    const loading = load(engine);
    await read();
    await loading;
    start?.(engine);
    await new Promise((done) => setTimeout(done));
    engine.resume();
    for (let now = 0; now < frames; now++) frame!(now * (1000 / 60));
    return engine;
  }

  it("saves the automatic state on a pause and at the end, once per moment", async () => {
    const engine = await running(500);
    engine.pause();
    await vi.waitFor(() => expect(states.saveAsync).toHaveBeenCalledTimes(1));
    expect(states.saveAsync.mock.calls[0]!.slice(0, 2)).toEqual(["a", 0]);
    engine.end();
    expect(player.save).toHaveBeenCalledTimes(1);
  });

  it("stays paused if the page went away before it goes on, and goes on when it returns", async () => {
    focused = false;
    const engine = await running(0);
    expect(engine.state.value).toBe("paused");
    focused = true;
    onVisibility();
    expect(engine.state.value).toBe("running");
  });

  it("drops a state that is not wanted any more when it is handed over", async () => {
    const engine = await running(500);
    expect(await engine.restoreAsync(new Uint8Array(4), () => false)).toBe(false);
    expect(engine.waiting.value).toBe(false);
    expect(engine.canSave.value).toBe(true);
    frame!(500 * (1000 / 60));
    expect(player.restore).not.toHaveBeenCalled();
  });

  it("reads no states for a load that was ended", async () => {
    states.loadAsync.mockClear();
    const engine = useEngine();
    const abandoned = load(engine);
    engine.end();
    await abandoned;
    expect(states.loadAsync).not.toHaveBeenCalled();
  });

  it("saves nothing before the start-up notice is over", async () => {
    const engine = await running(100);
    expect(engine.takeState(1)).toBe(false);
    engine.pause();
    engine.end();
    expect(player.save).not.toHaveBeenCalled();
  });

  it("puts the game's own files back and stores what the core changed, before the next start reads them", async () => {
    gameData.readAsync.mockResolvedValueOnce(new Map([["hi", new Uint8Array([1])]]));
    const engine = await running(10);
    expect(player.write).toHaveBeenCalledWith("/save/mame2003-plus/hi/a.hi", new Uint8Array([1]));
    const order: string[] = [];
    player.read.mockImplementation((path) => (path.endsWith(".hi") ? new Uint8Array([2]) : null));
    gameData.saveAsync.mockImplementationOnce(async () => void order.push("saved"));
    gameData.readAsync.mockImplementationOnce(async () => (order.push("read"), new Map()));
    engine.end();
    const next = load(engine);
    await read();
    await next;
    expect(gameData.saveAsync).toHaveBeenCalledExactlyOnceWith("a", "hi", new Uint8Array([2]));
    expect(order).toEqual(["saved", "read"]);
    player.read.mockImplementation(() => null);
  });

  it("drops the game without saving when continuing fails", async () => {
    player.restore.mockReturnValueOnce(false);
    const engine = await running(500, (engine) => void engine.continueAsync(new Uint8Array(4)));
    await vi.waitFor(() => expect(engine.continueFailed.value).toBe(true));
    expect(engine.state.value).toBe("ended");
    expect(player.save).not.toHaveBeenCalled();
    expect(states.saveAsync).not.toHaveBeenCalled();
  });

  it("ends a game whose state cannot be taken", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    player.save.mockImplementationOnce(() => {
      throw new Error("no memory left");
    });
    const engine = await running(500);
    engine.end();
    expect(engine.state.value).toBe("ended");
    expect(player.unload).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(engine.saveProblems.value).toEqual([{ game: "a", reason: "failed" }]));
  });

  it("tries again what a failed write left out", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    player.read.mockImplementation((path) => (path.endsWith(".hi") ? new Uint8Array([2]) : null));
    states.saveAsync.mockRejectedValueOnce(new Error("locked"));
    gameData.saveAsync.mockRejectedValueOnce(new Error("locked"));
    const engine = await running(500);
    engine.pause();
    await vi.waitFor(() => expect(engine.saveProblems.value).toEqual([{ game: "a", reason: "failed" }]));
    await engine.writeAsync(async () => {});
    engine.end();
    await engine.writeAsync(async () => {});
    expect(states.saveAsync).toHaveBeenCalledTimes(2);
    expect(gameData.saveAsync).toHaveBeenCalledTimes(2);
    expect(engine.saveProblems.value).toEqual([]);
    player.read.mockImplementation(() => null);
  });

  it("keeps the warning about one file when another one is saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    player.read.mockImplementation((path) => (path.endsWith(".hi") ? null : new Uint8Array([2])));
    gameData.saveAsync.mockRejectedValueOnce(new Error("locked"));
    const engine = await running(10);
    engine.end();
    await engine.writeAsync(async () => {});
    expect(gameData.saveAsync).toHaveBeenCalledTimes(2);
    expect(engine.saveProblems.value).toEqual([{ game: "a", reason: "failed" }]);
    player.read.mockImplementation(() => null);
  });

  it("reports an automatic state that cannot be written, and ends all the same", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    states.saveAsync.mockRejectedValueOnce(new Error("locked"));
    const engine = await running(500);
    engine.end();
    expect(engine.state.value).toBe("ended");
    await vi.waitFor(() => expect(engine.saveProblems.value).toEqual([{ game: "a", reason: "failed" }]));
  });

  it("drops a load that was ended, and takes the next one", async () => {
    const engine = useEngine();
    const first = load(engine);
    await vi.waitFor(() => expect(reading).toHaveLength(1));
    engine.end();
    expect(engine.state.value).toBe("idle");
    const second = load(engine);
    await vi.waitFor(() => expect(reading).toHaveLength(2));
    reading.shift()!();
    await first;
    expect(engine.state.value).toBe("loading");
    expect(listeners).not.toHaveBeenCalled();
    await read();
    await second;
    expect(engine.state.value).toBe("paused");
  });

  it("goes on after the page was hidden only with the focus", async () => {
    const engine = useEngine();
    const loading = load(engine);
    await read();
    await loading;
    engine.resume();
    page.hidden = true;
    onVisibility();
    page.hidden = false;
    focused = false;
    onVisibility();
    expect(engine.state.value).toBe("paused");
    focused = true;
    onVisibility();
    expect(engine.state.value).toBe("running");
  });

  it("tells how the picture of the loaded game lies", async () => {
    const engine = useEngine();
    const loading = load(engine);
    await read();
    await loading;
    expect(engine.shape.value).toEqual({ aspect: 0.75, rotation: 1 });
  });

  it("hands gamepads to the running game and releases those that went away", async () => {
    const engine = useEngine();
    const loading = load(engine);
    await read();
    await loading;
    engine.resume();
    const down = () => engine.input.nextFrame().filter((press) => press.down);
    const controls = new Set(["b0", "a0-"]);
    engine.readPads([{ index: 0, id: "pad", player: 1, controls }], DEFAULT_LAYOUT);
    expect(down()).toEqual([
      { player: 1, id: LIBRETRO_ID.left, down: true },
      { player: 1, id: LIBRETRO_ID.button1, down: true },
    ]);
    expect(down()).toHaveLength(2);
    engine.readPads([], DEFAULT_LAYOUT);
    expect(down()).toEqual([]);
  });

  it("follows the layout of each player and names the game's controls", async () => {
    const engine = useEngine();
    const loading = load(engine);
    await read();
    await loading;
    expect(engine.controls.value[0]).toEqual({ button1: "Fire" });
    engine.resume();
    const down = () => engine.input.nextFrame().filter((press) => press.down);
    const layout = layoutInEffect({ pad1: { button1: { axis: 2, sign: 1 }, button2: null } });
    const hold = (player: 0 | 1, ...controls: string[]) => engine.readPads([{ index: player, id: "pad", player, controls: new Set(controls) }], layout);
    hold(0, "a2+", "b0", "b1");
    expect(down()).toEqual([{ player: 0, id: LIBRETRO_ID.button1, down: true }]);
    hold(1, "b1");
    expect(down()).toEqual([{ player: 1, id: LIBRETRO_ID.button2, down: true }]);
  });

  it("forgets a held Select across a pause, and a gamepad that was replaced", async () => {
    const engine = useEngine();
    const loading = load(engine);
    await read();
    await loading;
    engine.resume();
    const down = () => engine.input.nextFrame().filter((press) => press.down);
    const hold = (id: string, player: 0 | null, ...controls: string[]) =>
      engine.readPads([{ index: 0, id, player, controls: new Set(controls) }], DEFAULT_LAYOUT);
    hold("pad", 0, "b8");
    engine.pause();
    engine.resume();
    hold("pad", 0);
    expect(down()).toEqual([]);
    hold("pad", 0, "b0");
    down();
    hold("other", null);
    expect(down()).toEqual([]);
  });

  it("says why a running game failed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const engine = useEngine();
    const loading = load(engine);
    await read();
    await loading;
    player.frame.mockImplementationOnce(() => {
      throw new Error("unreachable");
    });
    engine.resume();
    frame!(16);
    expect(engine.state.value).toBe("failed");
    expect(engine.problem.value).toEqual({ kind: "unknown", text: "unreachable" });
  });
});
