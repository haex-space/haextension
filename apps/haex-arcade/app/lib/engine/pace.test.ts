import { describe, expect, it } from "vitest";
import { createPacer } from "./pace";

const run = (fps: number, hz: number, seconds: number) => {
  const pacer = createPacer(fps);
  const due = Array.from({ length: hz * seconds + 1 }, (_, i) => pacer.framesDue((i * 1000) / hz));
  return { due, total: due.reduce((sum, n) => sum + n, 0) - 1 };
};

describe("createPacer", () => {
  it("runs one frame per drawing when game and screen have the same rate", () => {
    expect(run(60, 60, 10).due.every((n) => n === 1)).toBe(true);
  });

  it("keeps the game's rate on a faster and on a slower screen", () => {
    expect(Math.abs(run(60, 144, 10).total - 600)).toBeLessThanOrEqual(1);
    expect(Math.abs(run(60, 30, 10).total - 600)).toBeLessThanOrEqual(1);
  });

  it("does not catch up after a long gap", () => {
    const pacer = createPacer(60);
    pacer.framesDue(0);
    expect(pacer.framesDue(5000)).toBe(1);
    expect(pacer.framesDue(5100)).toBe(6);
  });
});
