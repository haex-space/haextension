import { describe, expect, it } from "vitest";
import { startProblem } from "./messages";

// Excerpts of what the pinned core says for prepared Gridlee files.
const MISSING = "[MAME 2003+] grdbprom.bin NOT FOUND\nRequired files are missing, the game cannot be run.\n\n[MAME 2003+] readroms failed\n";
const WRONG = "[MAME 2003+] grdbprom.bin WRONG CHECKSUMS:\n[MAME 2003+]     EXPECTED: CRC(04350348)\nWarnings flagged during ROM loading.\n";
const CUT =
  "[MAME 2003+] Error in zipfile gridlee.zip\nThe zipfile seems to be corrupt, please check it\n[MAME 2003+] gridfnla.bin NOT FOUND\n";

describe("startProblem", () => {
  it("names each missing file once", () => {
    const twice = `${MISSING}[MAME 2003+] pacman.6e    NOT FOUND\n[MAME 2003+] grdbprom.bin NOT FOUND\n`;
    expect(startProblem(twice, false)).toEqual({ kind: "missing", files: ["grdbprom.bin", "pacman.6e"] });
  });

  it("reports another version also for a game that loaded", () => {
    expect(startProblem(WRONG, true)).toEqual({ kind: "otherVersion" });
  });

  it("puts a damaged file before the files it makes missing", () => {
    expect(startProblem(CUT, false)).toEqual({ kind: "damaged" });
  });

  it("says nothing about a loaded game with missing samples", () => {
    expect(startProblem("[MAME 2003+] Missing audio sample: bounce1.wav\n", true)).toBeNull();
  });

  it("shows the core's text for anything else", () => {
    expect(startProblem("Game driver not found\n", false)).toEqual({ kind: "unknown", text: "Game driver not found" });
  });
});
