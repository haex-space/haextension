import { describe, expect, it } from "vitest";
import { DEFAULT_SOUND, parseFolder, parsePadAnswers, parseSound } from "./settings";

describe("settings", () => {
  it("reads a stored folder and nothing else as a folder", () => {
    expect(parseFolder(JSON.stringify("/roms"))).toBe("/roms");
    for (const text of [null, "", "{", "3", '""']) expect(parseFolder(text)).toBeNull();
  });

  it("keeps the valid answers of a gamepad set-up", () => {
    expect(parsePadAnswers('{"0":{"button":2},"12":{"axis":1,"sign":-1},"13":{"axis":1,"sign":0},"14":null}')).toEqual({
      0: { button: 2 },
      12: { axis: 1, sign: -1 },
    });
    for (const text of [null, "{", "3", "{}"]) expect(parsePadAnswers(text)).toBeNull();
  });

  it("keeps the valid fields of the sound settings", () => {
    expect(parseSound('{"volume":0.5,"muted":true}')).toEqual({ volume: 0.5, muted: true });
    expect(parseSound('{"volume":7,"muted":true}')).toEqual({ volume: DEFAULT_SOUND.volume, muted: true });
    expect(parseSound("not json")).toEqual(DEFAULT_SOUND);
  });
});
