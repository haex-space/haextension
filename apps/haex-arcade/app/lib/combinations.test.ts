import { describe, expect, it } from "vitest";
import { controllerScheme, DEFAULT_CONTROLLER_SCHEME } from "#haex-ui/lib/controller/scheme";
import { createCombinations } from "./combinations";

const reader = () => {
  const combinations = createCombinations();
  return (...controls: string[]) => {
    const { seen, commands } = combinations.read(new Set(controls));
    return { seen: [...seen], commands };
  };
};

describe("combinations", () => {
  it("passes everything without Select to the game", () => {
    expect(reader()("b0", "b9")).toEqual({ seen: ["b0", "b9"], commands: [] });
  });

  it.each([
    ["b9", "end"],
    ["b5", "save"],
    ["b4", "load"],
    ["b14", "slotPrevious"],
    ["a0-", "slotPrevious"],
    ["b15", "slotNext"],
    ["a0+", "slotNext"],
    ["b1", "menu"],
  ])("Select and %s is %s, once, and the game sees neither", (control, command) => {
    const read = reader();
    read("b8");
    expect(read("b8", control)).toEqual({ seen: [], commands: [command] });
    expect(read("b8", control)).toEqual({ seen: [], commands: [] });
    expect(read()).toEqual({ seen: [], commands: [] });
  });

  it("opens the menu with the button the person set in haex-vault", () => {
    controllerScheme.value = { ...DEFAULT_CONTROLLER_SCHEME, menu: 2 };
    expect(reader()("b8", "b2").commands).toEqual(["menu"]);
    expect(reader()("b8", "b3")).toEqual({ seen: ["b3"], commands: [] });
    controllerScheme.value = { ...DEFAULT_CONTROLLER_SCHEME };
  });

  it("counts two buttons pressed in the same moment", () => {
    expect(reader()("b8", "b9").commands).toEqual(["end"]);
  });

  it("hides the other half until it is released, also when Select goes first", () => {
    const read = reader();
    read("b8", "b5");
    expect(read("b5")).toEqual({ seen: [], commands: [] });
    read();
    expect(read("b5")).toEqual({ seen: ["b5"], commands: [] });
  });

  it("gives Select alone to the game on release, for one reading", () => {
    const read = reader();
    expect(read("b8")).toEqual({ seen: [], commands: [] });
    expect(read("b8", "b0")).toEqual({ seen: ["b0"], commands: [] });
    expect(read()).toEqual({ seen: ["b8"], commands: [] });
    expect(read()).toEqual({ seen: [], commands: [] });
  });

  it("leaves a button held before Select with the game", () => {
    const read = reader();
    read("b5");
    expect(read("b5", "b8")).toEqual({ seen: ["b5"], commands: [] });
  });
});
