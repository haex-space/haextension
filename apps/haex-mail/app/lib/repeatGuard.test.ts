import { describe, expect, it } from "vitest";
import { createRepeatGuard } from "./repeatGuard";

describe("createRepeatGuard", () => {
  it("lets a text through once per window, and other texts at any time", () => {
    let time = 0;
    const isNew = createRepeatGuard(1000, () => time);
    expect(isNew("server down")).toBe(true);
    time = 999;
    expect(isNew("server down")).toBe(false);
    expect(isNew("rule failed")).toBe(true);
    time = 1000;
    expect(isNew("server down")).toBe(true);
  });
});
