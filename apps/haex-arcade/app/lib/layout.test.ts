import { describe, expect, it } from "vitest";
import { ACTIONS, DEFAULT_LAYOUT, actionOfKey, layoutInEffect } from "./layout";

describe("layout", () => {
  it("gives every action its own key and control", () => {
    expect(new Set(ACTIONS.map((a) => DEFAULT_LAYOUT.keys[a].code)).size).toBe(ACTIONS.length);
    expect(new Set(ACTIONS.map((a) => JSON.stringify(DEFAULT_LAYOUT.pad[a]))).size).toBe(ACTIONS.length);
  });

  it("lets the game's changes win over the general ones, action by action", () => {
    const layout = layoutInEffect(
      { keys: { button1: { code: "KeyJ", label: "J" }, coin: { code: "KeyC", label: "C" } } },
      { keys: { button1: { code: "KeyK", label: "K" } }, pad: { start: { button: 16 } } },
    );
    expect(actionOfKey(layout, "KeyK")).toBe("button1");
    expect(actionOfKey(layout, "KeyJ")).toBeUndefined();
    expect(actionOfKey(layout, "KeyC")).toBe("coin");
    expect(layout.pad.start).toEqual({ button: 16 });
    expect(layout.pad.coin).toEqual(DEFAULT_LAYOUT.pad.coin);
  });
});
