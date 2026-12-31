import { describe, expect, it } from "vitest";
import { DEFAULT_SOUND, parseFolder, parseLayout, parsePadAnswers, parseSound } from "./settings";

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

  it("keeps the valid assignments of a layout", () => {
    const text = '{"keys":{"up":{"code":"KeyW","label":"W"},"down":{"code":""},"coin":null,"jump":{"code":"KeyJ","label":"J"}},"pad1":{"start":{"axis":2,"sign":1},"up":3},"pad2":{"up":"x"}}';
    expect(parseLayout(text)).toEqual({ keys: { up: { code: "KeyW", label: "W" }, coin: null }, pad1: { start: { axis: 2, sign: 1 } } });
    for (const broken of [null, "{", "3", "[]", '{"keys":null}']) expect(parseLayout(broken)).toEqual({});
  });

  it("keeps the valid fields of the sound settings", () => {
    expect(parseSound('{"volume":0.5,"muted":true}')).toEqual({ volume: 0.5, muted: true });
    expect(parseSound('{"volume":7,"muted":true}')).toEqual({ volume: DEFAULT_SOUND.volume, muted: true });
    expect(parseSound("not json")).toEqual(DEFAULT_SOUND);
  });
});
