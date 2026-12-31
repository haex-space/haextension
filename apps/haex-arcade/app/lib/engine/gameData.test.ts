import { describe, expect, it } from "vitest";
import { createGameData } from "./gameData";

function setup(stored: [("nvram" | "hi" | "cfg"), Uint8Array][] = []) {
  const files = new Map<string, Uint8Array>();
  const player = { read: (path: string) => files.get(path) ?? null, write: (path: string, data: Uint8Array) => void files.set(path, data) };
  return { files, data: createGameData(player, "pang", new Map(stored)) };
}

describe("createGameData", () => {
  it("puts stored files back and does not report them as changed", () => {
    const { files, data } = setup([["nvram", new Uint8Array([1, 2])]]);
    expect(files.get("/save/mame2003-plus/nvram/pang.nv")).toEqual(new Uint8Array([1, 2]));
    expect(data.changed()).toEqual([]);
  });

  it("reports a change once, and only of the kinds asked for", () => {
    const { files, data } = setup();
    files.set("/save/mame2003-plus/hi/pang.hi", new Uint8Array([1]));
    files.set("/save/mame2003-plus/cfg/pang.cfg", new Uint8Array([2]));
    expect(data.changed(["hi"])).toEqual([["hi", new Uint8Array([1])]]);
    expect(data.changed()).toEqual([["cfg", new Uint8Array([2])]]);
    expect(data.changed()).toEqual([]);
  });

  it("never reports an empty hi, so it cannot replace a stored one", () => {
    const { files, data } = setup([["hi", new Uint8Array([9])]]);
    files.set("/save/mame2003-plus/hi/pang.hi", new Uint8Array(0));
    expect(data.changed()).toEqual([]);
  });
});
