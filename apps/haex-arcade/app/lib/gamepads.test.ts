import { describe, expect, it } from "vitest";
import { createGamepads } from "./gamepads";

const pad = (index: number, ...pressed: number[]) => ({
  index,
  id: `pad ${index}`,
  mapping: "standard",
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i) })),
});
const seen = (reads: ReturnType<ReturnType<typeof createGamepads>["read"]>) =>
  reads.map(({ index, player, controls }) => ({ index, player, controls: [...controls] }));

describe("createGamepads", () => {
  it("assigns the players in the order of the first press", () => {
    const gamepads = createGamepads();
    expect(seen(gamepads.read([pad(0), pad(1, 0)]))).toEqual([
      { index: 0, player: null, controls: [] },
      { index: 1, player: 0, controls: ["b0"] },
    ]);
    expect(gamepads.read([pad(0, 0), pad(1), pad(2, 0)]).map((read) => read.player)).toEqual([1, 0, null]);
  });

  it("frees the player of a gamepad that went away", () => {
    const gamepads = createGamepads();
    gamepads.read([pad(0, 0), pad(1, 0)]);
    gamepads.read([null, pad(1)]);
    expect(gamepads.read([pad(0), pad(1), pad(2, 0)]).map((read) => read.player)).toEqual([null, 1, 0]);
  });

  it("counts a button held during a suspension only after it was released", () => {
    const gamepads = createGamepads();
    gamepads.read([pad(0, 1)]);
    gamepads.suspend();
    expect(gamepads.read([pad(0, 0, 1)])[0]!.controls).toEqual(new Set());
    expect(gamepads.read([pad(0, 0, 3)])[0]!.controls).toEqual(new Set(["b3"]));
    expect(gamepads.read([pad(0, 0)])[0]!.controls).toEqual(new Set());
    gamepads.read([pad(0)]);
    expect(gamepads.read([pad(0, 0)])[0]!.controls).toEqual(new Set(["b0"]));
  });

  it("leaves out a gamepad it cannot read", () => {
    expect(createGamepads().read([{ ...pad(0, 0), mapping: "" }])).toEqual([]);
  });

  it("counts a button held while the set-up arrived only after it was released", () => {
    const gamepads = createGamepads();
    const unknown = (...pressed: number[]) => ({ ...pad(0, ...pressed), mapping: "" });
    const answers = () => ({ 0: { button: 0 } });
    expect(gamepads.read([unknown(0)])).toEqual([]);
    expect(gamepads.read([unknown(0)], answers)[0]!.controls).toEqual(new Set());
    gamepads.read([unknown()], answers);
    expect(gamepads.read([unknown(0)], answers)[0]!.controls).toEqual(new Set(["b0"]));
  });

  it("names the gamepad of a player, or the one left for them", () => {
    const gamepads = createGamepads();
    gamepads.read([{ ...pad(0), id: "first" }, { ...pad(1, 0), id: "second" }]);
    expect([gamepads.idOf(0), gamepads.idOf(1)]).toEqual(["second", "first"]);
  });
});
