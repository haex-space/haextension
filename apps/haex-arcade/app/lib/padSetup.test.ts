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

  it("takes an axis in its direction, and not one that rests at an end", () => {
    const setup = createPadSetup();
    setup.read(pad(), 0);
    setup.read(pad([], [-0.9, -1]), 10);
    expect(setup.read(pad(), 20).answers).toEqual({ [CONTROLS[0]!]: { axis: 0, sign: -1 } });
    setup.read(pad([], [0, 1]), 30);
    expect(setup.read(pad(), 40).answers[CONTROLS[1]!]).toEqual({ axis: 1, sign: 1 });
  });

  it("takes only buttons after the directions, whatever a trigger's axis does", () => {
    const setup = createPadSetup();
    setup.read(pad([], [0, 0]), 0);
    let now = 0;
    const tap = (button: number, axes?: number[]) => {
      setup.read(pad([button], axes), (now += 10));
      return setup.read(pad([], axes), (now += 10));
    };
    for (const button of [0, 1, 2, 3]) tap(button, [0, 0]);
    expect(setup.read(pad([], [0, -1]), (now += 10)).step).toBe(4);
    expect(tap(5, [0, -1])).toMatchObject({ step: 5, answers: { [CONTROLS[4]!]: { button: 5 } } });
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
