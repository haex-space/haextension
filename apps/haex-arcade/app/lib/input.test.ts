import { describe, expect, it } from "vitest";
import { createInput, hasModifier } from "./input";
import { LIBRETRO_ID } from "./layout";

const down = (input: ReturnType<typeof createInput>, player = 0) =>
  input.nextFrame().filter((press) => press.down && press.player === player).map((press) => press.id);

describe("createInput", () => {
  it("lets a press that ends before the frame count for one frame", () => {
    const input = createInput();
    input.press(0, "coin", "key");
    input.release(0, "coin", "key");
    expect(down(input)).toEqual([LIBRETRO_ID.coin]);
    expect(down(input)).toEqual([]);
  });

  it("holds an action until every source has released it", () => {
    const input = createInput();
    input.press(0, "left", "pad");
    input.press(0, "left", "stick");
    down(input);
    input.release(0, "left", "stick");
    expect(down(input)).toEqual([LIBRETRO_ID.left]);
    input.release(0, "left", "pad");
    expect(down(input)).toEqual([]);
  });

  it("keeps the players apart and releases everything at once", () => {
    const input = createInput();
    input.press(1, "button1", "pad");
    expect(down(input, 0)).toEqual([]);
    expect(down(input, 1)).toEqual([LIBRETRO_ID.button1]);
    input.releaseAll();
    expect(down(input, 1)).toEqual([]);
  });

  it("tells once that Start was pressed without a coin", () => {
    const input = createInput();
    input.press(0, "start", "pad");
    input.press(0, "start", "pad");
    expect([input.askedForCoin(), input.askedForCoin()]).toEqual([true, false]);
    input.release(0, "start", "pad");
    input.press(0, "coin", "pad");
    input.press(0, "start", "pad");
    expect(input.askedForCoin()).toBe(false);
    input.release(0, "start", "pad");
    input.forgetCoin();
    input.press(0, "start", "pad");
    expect(input.askedForCoin()).toBe(true);
  });

  it("asks for a coin in a loaded state only when Start is pressed repeatedly", () => {
    const input = createInput();
    input.mayHoldCoins();
    const start = () => {
      input.press(0, "start", "pad");
      input.release(0, "start", "pad");
      return input.askedForCoin();
    };
    expect([start(), start(), start(), start()]).toEqual([false, false, true, false]);
  });

  it("knows the presses that belong to haex-vault", () => {
    expect(hasModifier({ ctrlKey: false, altKey: true, metaKey: false })).toBe(true);
    expect(hasModifier({ ctrlKey: false, altKey: false, metaKey: false })).toBe(false);
  });
});
