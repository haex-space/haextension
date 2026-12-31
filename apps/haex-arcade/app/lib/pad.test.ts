import { describe, expect, it } from "vitest";
import { controlId, controlOf, readPad } from "./pad";

const pad = (pressed: number[] = [], axes = [0, 0, 0, 0], mapping = "standard") => ({
  mapping,
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })),
});

describe("controlOf", () => {
  it("is the way back from an id", () => {
    for (const control of [{ button: 12 }, { axis: 2, sign: 1 as const }, { axis: 3, sign: -1 as const }]) expect(controlOf(controlId(control))).toEqual(control);
  });
});

describe("readPad", () => {
  it("names the pressed buttons", () => {
    expect(readPad(pad([0, 9]))).toEqual(new Set(["b0", "b9"]));
  });

  it("reads the direction of a stick beyond the dead zone only", () => {
    expect(readPad(pad([], [-0.9, 0.3, 0, 0.8]))).toEqual(new Set(["a0-", "a3+"]));
  });

  it("is nothing for a gamepad without the standard layout that was not set up", () => {
    expect(readPad(pad([0], undefined, ""))).toBeNull();
  });

  it("reads such a gamepad by the answers, as standard buttons", () => {
    const answers = { 0: { button: 2 }, 14: { axis: 4, sign: -1 as const } };
    expect(readPad(pad([2, 7], [0, 0, 0, 0, -1], ""), answers)).toEqual(new Set(["b0", "b14"]));
  });
});
