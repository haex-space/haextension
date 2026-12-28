import { describe, expect, it, vi } from "vitest";
import { createInput } from "../input";
import { createRun, type RunState } from "./loop";

function setup() {
  let pending: ((now: number) => void) | null = null;
  const states: RunState[] = [];
  const player = {
    fps: () => 60, rate: () => 48000, frame: vi.fn(), press: vi.fn(), reset: vi.fn(), unload: vi.fn(),
    sound: () => new Int16Array(0), picture: () => ({ width: 1, height: 1, pixels: new Uint8Array(4) }),
  };
  const sound = { set: () => 0, push: vi.fn(), silence: vi.fn(), close: () => {} };
  const run = createRun(player as never, sound as never, createInput(), {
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
  return { run, player, sound, states, draw, waiting: () => pending !== null };
}

describe("createRun", () => {
  it("runs one frame per drawing and counts the start-up notice", () => {
    const { run, player, draw } = setup();
    run.start();
    draw(479);
    expect(run.noticeOver()).toBe(false);
    draw(2);
    expect(run.noticeOver()).toBe(true);
    expect(player.frame).toHaveBeenCalledTimes(481);
    expect(run.fps()).toBeGreaterThan(59);
    run.restart();
    expect(run.noticeOver()).toBe(false);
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
});
