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

  it("takes a trigger that reads 0 until touched and then rests at an end", () => {
    const setup = createPadSetup();
    setup.read(pad([], [0, 0]), 0);
    setup.read(pad([], [0, 1]), 10);
    setup.read(pad([], [0, -1]), 20);
    expect(setup.read(pad([], [0, -1]), 1020)).toEqual({ step: 1, answers: { [CONTROLS[0]!]: { axis: 1, sign: 1 } } });
    setup.read(pad([], [0, 1]), 1030);
    expect(setup.read(pad([], [0, -1]), 1040).step).toBe(2);
  });

  it("goes on with a button when an axis came to rest by itself", () => {
    const setup = createPadSetup();
    setup.read(pad([], [0, 0]), 0);
    setup.read(pad([], [0, -1]), 10);
    setup.read(pad([4], [0, -1]), 20);
    expect(setup.read(pad([], [0, -1]), 30)).toEqual({ step: 1, answers: { [CONTROLS[0]!]: { button: 4 } } });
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
