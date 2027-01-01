import { describe, expect, it } from "vitest";
import { CONTROLS, createPadSetup } from "./padSetup";

const pad = (pressed: number[] = [], axes = [0, -1]) => ({
  mapping: "",
  axes,
  buttons: Array.from({ length: 8 }, (_, i) => ({ pressed: pressed.includes(i) })),
});

describe("createPadSetup", () => {
  it("takes a button when it is released and asks for the next control", () => {
    const setup = createPadSetup();
    setup.read(pad(), 0);
    expect(setup.read(pad([3]), 10).step).toBe(0);
    expect(setup.read(pad(), 20)).toEqual({ step: 1, answers: { [CONTROLS[0]!]: { button: 3 } } });
  });

  /** Plays readings of the axes, each held for some milliseconds and read every 10. */
  const player = (setup: ReturnType<typeof createPadSetup>) => {
    let now = 0;
    return (axes: number[], ms: number, pressed: number[] = []) => {
      let read = setup.read(pad(pressed, axes), now);
      for (const until = now + ms; now < until; now += 10) read = setup.read(pad(pressed, axes), now);
      return read;
    };
  };

  it("takes an axis in its direction, and not one that rests at an end", () => {
    const play = player(createPadSetup());
    play([0, -1], 50);
    play([-0.9, -1], 50);
    expect(play([0, -1], 200).answers).toEqual({ [CONTROLS[0]!]: { axis: 0, sign: -1 } });
    play([0, 1], 50);
    expect(play([0, -1], 50).answers[CONTROLS[1]!]).toEqual({ axis: 1, sign: 1 });
  });

  it.each([
    ["in one jump", []],
    ["through the middle", [0.2, -0.3]],
  ])("takes two triggers that read 0 until touched, let go %s", (_, between) => {
    const play = player(createPadSetup());
    play([0, 0], 50);
    play([1, 0], 200);
    for (const value of between) play([value, 0], 10);
    play([-1, 0], 1500);
    play([-1, 1], 200);
    for (const value of between) play([-1, value], 10);
    expect(play([-1, -1], 1500)).toEqual({ step: 2, answers: { [CONTROLS[0]!]: { axis: 0, sign: 1 }, [CONTROLS[1]!]: { axis: 1, sign: 1 } } });
  });

  it("is not stopped by an axis that came to rest at an end by itself", () => {
    const play = player(createPadSetup());
    play([0, 0], 50);
    play([0, -1], 3100);
    play([0, -1], 50, [4]);
    expect(play([0, -1], 50)).toEqual({ step: 1, answers: { [CONTROLS[0]!]: { button: 4 } } });
  });

  it("takes the axis of a trigger that also reports a button", () => {
    const play = player(createPadSetup());
    play([0, -1], 50);
    play([0, 0.7], 20);
    play([0, 1], 200, [6]);
    play([0, 0.7], 20);
    expect(play([0, -1], 200)).toEqual({ step: 1, answers: { [CONTROLS[0]!]: { axis: 1, sign: 1 } } });
    play([0, -1], 50, [2]);
    expect(play([0, -1], 50).answers[CONTROLS[1]!]).toEqual({ button: 2 });
  });

  it("still takes a direction the person slipped onto before", () => {
    const play = player(createPadSetup());
    play([0, 0], 50);
    play([0, -1], 50);
    play([0, 1], 1200);
    expect(play([0, 0], 1200)).toEqual({ step: 1, answers: { [CONTROLS[0]!]: { axis: 1, sign: -1 } } });
    play([0, 1], 50);
    expect(play([0, 0], 50).answers[CONTROLS[1]!]).toEqual({ axis: 1, sign: 1 });
  });

  it("does not count what is held when it starts", () => {
    const setup = createPadSetup();
    setup.read(pad([2]), 0);
    expect(setup.read(pad(), 10)).toEqual({ step: 0, answers: {} });
  });

  it("skips a control when a button is held, once per holding", () => {
    const setup = createPadSetup();
    setup.read(pad(), 0);
    setup.read(pad([1]), 10);
    expect(setup.read(pad([1]), 1010).step).toBe(1);
    expect(setup.read(pad([1]), 3000).step).toBe(1);
    expect(setup.read(pad(), 3010)).toEqual({ step: 1, answers: {} });
  });
});
