import { describe, expect, it } from "vitest";
import { createPadKeys, nextElement } from "./navigation";

const box = (left: number, top: number, width = 10, height = 10) => ({ left, top, width, height });

describe("nextElement", () => {
  // Two buttons above each other with a row of two below them.
  const boxes = [box(0, 0, 30), box(0, 20, 30), box(0, 40), box(20, 40)];

  it("takes the nearest one in the direction", () => {
    expect(nextElement(boxes, boxes[0]!, "down")).toBe(1);
    expect(nextElement(boxes, boxes[3]!, "up")).toBe(1);
    expect(nextElement(boxes, boxes[2]!, "right")).toBe(3);
  });

  it("prefers what lies in the same column, however wide it is", () => {
    // A slider at the right end, under a wide button and a small one far above.
    const slider = box(450, 100);
    expect(nextElement([box(470, 0), box(0, 60, 480)], slider, "up")).toBe(1);
  });

  it("is none at the edge", () => {
    expect(nextElement(boxes, boxes[0]!, "up")).toBeNull();
    expect(nextElement(boxes, boxes[1]!, "left")).toBeNull();
  });
});

describe("createPadKeys", () => {
  const set = (...controls: string[]) => new Set(controls);

  it("gives a key once per press", () => {
    const keys = createPadKeys();
    expect(keys.read(set("b0", "b1"), 0)).toEqual(["Enter", "Escape"]);
    expect(keys.read(set("b0"), 1000)).toEqual([]);
    keys.read(set(), 1001);
    expect(keys.read(set("b0", "b2", "b3", "b4", "b5"), 1002)).toEqual(["Enter", "Controls", "Search", "PageUp", "PageDown"]);
  });

  it("repeats a direction while it is held, after a moment", () => {
    const keys = createPadKeys();
    expect(keys.read(set("b13"), 0)).toEqual(["ArrowDown"]);
    expect(keys.read(set("b13"), 399)).toEqual([]);
    expect(keys.read(set("b13"), 400)).toEqual(["ArrowDown"]);
    expect(keys.read(set("b13"), 450)).toEqual([]);
    expect(keys.read(set("b13"), 500)).toEqual(["ArrowDown"]);
  });

  it("takes the left stick as the direction pad", () => {
    expect(createPadKeys().read(set("a0-", "a1+", "b14"), 0)).toEqual(["ArrowLeft", "ArrowDown"]);
  });
});
