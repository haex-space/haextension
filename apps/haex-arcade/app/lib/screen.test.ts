import { describe, expect, it } from "vitest";
import { fitPicture, isPhone } from "./screen";

describe("fitPicture", () => {
  it("fits the proportions of the game into a wider and into a higher box", () => {
    expect(fitPicture({ width: 1600, height: 900 }, { aspect: 4 / 3, rotation: 0 })).toEqual({ width: 1200, height: 900, turn: 0 });
    expect(fitPicture({ width: 600, height: 900 }, { aspect: 4 / 3, rotation: 0 })).toEqual({ width: 600, height: 450, turn: 0 });
  });

  it("turns a vertical game: the canvas has the box's sides swapped and turns counter-clockwise", () => {
    // The aspect is the one of the picture as shown, 3:4.
    expect(fitPicture({ width: 1600, height: 900 }, { aspect: 3 / 4, rotation: 1 })).toEqual({ width: 900, height: 675, turn: -90 });
    expect(fitPicture({ width: 1600, height: 900 }, { aspect: 4 / 3, rotation: 2 })).toEqual({ width: 1200, height: 900, turn: -180 });
  });

  it("falls back to 4:3 without a usable aspect", () => {
    expect(fitPicture({ width: 400, height: 300 }, { aspect: 0, rotation: 0 })).toEqual({ width: 400, height: 300, turn: 0 });
  });
});

describe("isPhone", () => {
  it("is true for the phone platforms only", () => {
    expect(["android", "ios"].map(isPhone)).toEqual([true, true]);
    expect(["linux", "macos", "windows", undefined].map(isPhone)).toEqual([false, false, false, false]);
  });
});
