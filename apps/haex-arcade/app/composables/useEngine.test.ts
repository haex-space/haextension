import { beforeEach, describe, expect, it, vi } from "vitest";
import { readonly, ref, shallowReadonly, shallowRef } from "vue";

const player = {
  fps: () => 60, rate: () => 48000, frame: vi.fn(), press: vi.fn(), reset: vi.fn(), unload: vi.fn(),
  sound: () => new Int16Array(0), picture: () => ({ width: 1, height: 1, pixels: new Uint8Array(4) }),
  load: vi.fn(() => true), message: () => "", aspect: () => 0.75, rotation: () => 1,
};
let reading: (() => void)[] = [];
let frame: ((now: number) => void) | null = null;
const listeners = vi.fn();
let onVisibility: () => void;
let focused = true;

vi.mock("~/lib/engine/load", () => ({
  createEngineLoader: () => async () => player,
  putGameFiles: () => new Promise<string>((done) => reading.push(() => done("/roms/a.zip"))),
}));
vi.mock("~/lib/engine/sound", () => ({ createSound: () => ({ set: () => 0, push: () => {}, silence: () => {}, close: () => {} }) }));

for (const [name, value] of Object.entries({ ref, shallowRef, readonly, shallowReadonly })) vi.stubGlobal(name, value);
vi.stubGlobal("useHaexVaultStore", () => ({}));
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
const { DEFAULT_LAYOUT, LIBRETRO_ID } = await import("~/lib/layout");
const load = (engine: ReturnType<typeof useEngine>) =>
  engine.loadAsync("a", {} as never, {} as never, {} as never, { volume: 1, muted: false });
const read = async () => {
  await vi.waitFor(() => expect(reading.length).toBeGreaterThan(0));
  reading.shift()!();
};

describe("useEngine", () => {
  beforeEach(() => {
    useEngine().end();
    reading = [];
    listeners.mockClear();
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
