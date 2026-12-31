import { describe, expect, it } from "vitest";
import { CORE_COMMIT } from "./engine/core";
import { unpack } from "./engine/load";
import { bySlot, mayLoad, packState, stateId, StateTooLargeError, stepSlot, type SavedState } from "./states";

const state = (slot: SavedState["slot"], coreVersion = CORE_COMMIT): SavedState => ({ slot, picture: "", coreVersion, savedAt: "" });

describe("states", () => {
  it("has one id for the same slot on every device", () => {
    expect(stateId("arcade", "pang", 3)).toBe("arcade:pang:3");
  });

  it("packs a state and gets it back", async () => {
    const bytes = new Uint8Array(50_000).map((_, index) => index % 7);
    const packed = await packState(bytes);
    expect(packed.length).toBeLessThan(5_000);
    expect(await unpack(packed)).toEqual(bytes);
  });

  it("refuses a state that is too large when packed", async () => {
    await expect(packState(new Uint8Array(1000), 10)).rejects.toBeInstanceOf(StateTooLargeError);
  });

  it("loads only states of this build of the core", () => {
    expect(mayLoad(state(1))).toBe(true);
    expect(mayLoad(state(1, "older"))).toBe(false);
  });

  it("lists five slots without the automatic state", () => {
    const slots = bySlot([state(0), state(4)]);
    expect(slots.map(({ slot }) => slot)).toEqual([1, 2, 3, 4, 5]);
    expect(slots.filter(({ state }) => state).map(({ slot }) => slot)).toEqual([4]);
  });

  it("goes around the ends of the slots", () => {
    expect(stepSlot(5, 1)).toBe(1);
    expect(stepSlot(1, -1)).toBe(5);
    expect(stepSlot(2, 1)).toBe(3);
  });
});
