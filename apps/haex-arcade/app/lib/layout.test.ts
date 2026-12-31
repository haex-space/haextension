import { describe, expect, it } from "vitest";
import { ACTIONS, DEFAULT_LAYOUT, actionsOfKey, assign, controlNames, keyOf, layoutInEffect, sameBinding, usedBy, type LayoutChanges } from "./layout";

describe("layout", () => {
  it("gives every action its own key and control", () => {
    expect(new Set(ACTIONS.map((a) => DEFAULT_LAYOUT.keys[a]!.code)).size).toBe(ACTIONS.length);
    expect(new Set(ACTIONS.map((a) => JSON.stringify(DEFAULT_LAYOUT.pad1[a]))).size).toBe(ACTIONS.length);
  });

  it("lets the game's changes win over the general ones, action by action", () => {
    const layout = layoutInEffect(
      { keys: { button1: { code: "KeyJ", label: "J" }, coin: { code: "KeyC", label: "C" } } },
      { keys: { button1: { code: "KeyK", label: "K" } }, pad1: { start: { button: 16 } } },
    );
    expect(actionsOfKey(layout, "KeyK")).toEqual(["button1"]);
    expect(actionsOfKey(layout, "KeyJ")).toEqual([]);
    expect(actionsOfKey(layout, "KeyC")).toEqual(["coin"]);
    expect(layout.pad1.start).toEqual({ button: 16 });
    expect(layout.pad1.coin).toEqual(DEFAULT_LAYOUT.pad1.coin);
    expect(layout.pad2).toEqual(DEFAULT_LAYOUT.pad2);
  });

  const J = { code: "KeyJ", label: "J" };

  it("takes a key from the action that had it, on the level that is changed", () => {
    const general = assign(DEFAULT_LAYOUT, {}, "keys", "button1", J);
    expect(general).toEqual({ keys: { button1: J } });
    const below = layoutInEffect(general);
    expect(usedBy(below, "keys", J, "button2")).toEqual(["button1"]);
    const game = assign(below, {}, "keys", "button2", J);
    expect(game).toEqual({ keys: { button1: null, button2: J } });
    expect(actionsOfKey(layoutInEffect(general, game), "KeyJ")).toEqual(["button2"]);
    expect(actionsOfKey(below, "KeyJ")).toEqual(["button1"]);
  });

  it("keeps nothing that equals the level below, and leaves the other devices alone", () => {
    const changes: LayoutChanges = { keys: { button1: J }, pad2: { coin: { button: 9 } } };
    expect(assign(DEFAULT_LAYOUT, changes, "keys", "button1", { code: "KeyA", label: "a" })).toEqual({ pad2: { coin: { button: 9 } } });
    expect(assign(DEFAULT_LAYOUT, {}, "pad1", "button1", { axis: 2, sign: 1 })).toEqual({ pad1: { button1: { axis: 2, sign: 1 } } });
  });

  it("finds a key that a general change and a game use twice", () => {
    const layout = layoutInEffect({ keys: { button1: J } }, { keys: { button2: J } });
    expect(actionsOfKey(layout, "KeyJ")).toEqual(["button1", "button2"]);
    expect(usedBy(layout, "keys", J, "button1")).toEqual(["button2"]);
    expect(usedBy(layoutInEffect({ keys: { up: null, down: null } }), "keys", null, "up")).toEqual([]);
  });

  it("compares assignments by their key, not by its label", () => {
    expect(sameBinding(J, { code: "KeyJ", label: "j" })).toBe(true);
    expect(sameBinding(null, null)).toBe(true);
    expect(sameBinding(J, null)).toBe(false);
  });

  it("refuses the keys of haex-vault and names the others", () => {
    for (const code of ["ControlLeft", "AltRight", "MetaLeft", "Tab", "Escape", "CapsLock", ""]) expect(keyOf({ code, key: "x" })).toBeNull();
    expect(keyOf({ code: "KeyZ", key: "y" })).toEqual({ code: "KeyZ", label: "Y" });
    expect(keyOf({ code: "Minus", key: "ß" })?.label).toBe("ß");
    expect(keyOf({ code: "Numpad1", key: "1" })?.label).toBe("Num 1");
    expect(keyOf({ code: "Space", key: " " })?.label).toBe("␣");
    expect(keyOf({ code: "F2", key: "F2" })?.label).toBe("F2");
  });

  it("reads the names the core gives", () => {
    expect(controlNames("0\t0\tFire\n1\t8\tJump\n0\t99\tOther\n2\t0\tThird\n")).toEqual({ 0: { button1: "Fire" }, 1: { button2: "Jump" } });
  });
});
