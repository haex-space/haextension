import { describe, expect, it, vi } from "vitest";
import { createInput } from "../input";
import { createRun, type RunState } from "./loop";

function setup() {
  let pending: ((now: number) => void) | null = null;
  const states: RunState[] = [];
  const player = {
    fps: () => 60, rate: () => 48000, frame: vi.fn(), press: vi.fn(), reset: vi.fn(), unload: vi.fn(), restore: vi.fn(() => true),
    sound: () => new Int16Array(0), picture: () => ({ width: 1, height: 1, pixels: new Uint8Array(4) }),
  };
  const sound = { set: () => 0, push: vi.fn(), silence: vi.fn(), close: () => {} };
  const input = createInput();
  const run = createRun(player as never, sound as never, input, {
    draw: vi.fn(),
    requestFrame: (callback) => ((pending = callback), 1),
    cancelFrame: () => (pending = null),
    changed: (state) => states.push(state),
  });
  let now = 0;
  const draw = (times: number) => {
    for (let i = 0; i < times; i++) {
      const callback = pending;
      pending = null;
      callback?.((now += 1000 / 60));
    }
  };
  const at = (time: number) => (now = time);
  return { run, input, player, sound, states, draw, at, waiting: () => pending !== null };
}

describe("createRun", () => {
  it("runs one frame per drawing and counts the start-up notice", () => {
    const { run, player, draw } = setup();
    run.start();
    draw(479);
    expect(run.canSave()).toBe(false);
    draw(2);
    expect(run.canSave()).toBe(true);
    expect(player.frame).toHaveBeenCalledTimes(481);
    expect(run.fps()).toBeGreaterThan(59);
    // The machine boots again, and a state of that would lose high scores.
    run.restart();
    expect(player.reset).toHaveBeenCalledTimes(1);
    draw(479);
    expect(run.canSave()).toBe(false);
    draw(1);
    expect(run.canSave()).toBe(true);
  });

  it("restores after the start-up notice and gives the game no input until then", () => {
    const { run, input, player, draw } = setup();
    const done = vi.fn();
    const state = new Uint8Array([1]);
    run.restore(state, done);
    run.start();
    input.press(0, "button1", "KeyA");
    draw(479);
    expect(player.press).not.toHaveBeenCalled();
    expect(player.restore).not.toHaveBeenCalled();
    expect(run.canSave()).toBe(false);
    draw(1);
    expect(player.restore).toHaveBeenCalledExactlyOnceWith(state);
    expect(done).toHaveBeenCalledExactlyOnceWith(true);
    expect(run.canSave()).toBe(true);
    draw(1);
    expect(player.press).toHaveBeenCalled();
  });

  it("lets the core boot again before it restores a state after a restart", () => {
    const { run, player, draw } = setup();
    run.start();
    draw(600);
    run.restart();
    run.restore(new Uint8Array(1), () => {});
    draw(479);
    expect(player.restore).not.toHaveBeenCalled();
    draw(1);
    expect(player.restore).toHaveBeenCalledTimes(1);
  });

  it("forgets a state that waits when the game is restarted", () => {
    const { run, player, draw } = setup();
    run.restore(new Uint8Array(1), () => {});
    run.start();
    draw(10);
    run.restart();
    expect(run.waiting()).toBe(false);
    draw(600);
    expect(player.restore).not.toHaveBeenCalled();
  });

  it("goes on by itself only after a pause the page caused", () => {
    const { run, sound, draw, waiting } = setup();
    run.start();
    draw(1);
    run.pause("person");
    expect(sound.silence).toHaveBeenCalled();
    expect(waiting()).toBe(false);
    run.pageReturned();
    expect(run.state()).toBe("paused");
    run.start();
    run.pause("page");
    run.pageReturned();
    expect(run.state()).toBe("running");
  });

  it("stays paused if the person pauses while the page has paused it", () => {
    const { run } = setup();
    run.start();
    run.pause("page");
    run.pause("person");
    run.pageReturned();
    expect(run.state()).toBe("paused");
  });

  it("unloads once at the end and draws nothing afterwards", () => {
    const { run, player, states, waiting } = setup();
    run.start();
    run.end();
    run.end();
    run.start();
    expect(player.unload).toHaveBeenCalledTimes(1);
    expect(states).toEqual(["running", "ended"]);
    expect(waiting()).toBe(false);
  });

  it("ends as failed when the engine crashes", () => {
    const { run, player, draw, waiting } = setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    player.frame.mockImplementation(() => {
      throw new Error("unreachable");
    });
    run.start();
    draw(1);
    expect(run.state()).toBe("failed");
    expect(waiting()).toBe(false);
  });

  it("measures the frame rate from the first drawing, also after a pause", () => {
    const { run, draw, at } = setup();
    at(60_000);
    run.start();
    draw(30);
    expect(run.fps()).toBe(0);
    draw(40);
    expect(run.fps()).toBeGreaterThan(59);
    run.pause("person");
    at(120_000);
    run.start();
    expect(run.fps()).toBe(0);
    draw(30);
    expect(run.fps()).toBe(0);
  });

  it("does not run the time of a short pause", () => {
    const { run, player, draw, at } = setup();
    run.start();
    draw(1);
    run.pause("person");
    at(200);
    run.start();
    player.frame.mockClear();
    draw(1);
    expect(player.frame).toHaveBeenCalledTimes(1);
  });
});
