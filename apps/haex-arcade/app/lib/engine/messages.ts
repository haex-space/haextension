/** The only place that reads the core's messages (`player_message`, research R-7). */

export type StartProblem =
  | { kind: "damaged" }
  | { kind: "missing"; files: string[] }
  | { kind: "otherVersion" }
  | { kind: "unknown"; text: string };

const DAMAGED = /zipfile seems to be corrupt|format of this zipfile is not supported/;
const MISSING = /^\[MAME 2003\+\] (\S+)\s+NOT FOUND/gm;
const OTHER_VERSION = /WRONG CHECKSUMS|WRONG LENGTH|INCORRECT LENGTH/;

/**
 * What to tell the person after `player_load`; null if there is nothing to tell. A game of another
 * version loads and is still reported, so the person can decide. The order matters: for a damaged
 * ZIP the core also reports every file as missing.
 */
export function startProblem(message: string, loaded: boolean): StartProblem | null {
  if (!loaded) {
    if (DAMAGED.test(message)) return { kind: "damaged" };
    const files = [...new Set([...message.matchAll(MISSING)].map((match) => match[1]!))];
    if (files.length) return { kind: "missing", files };
  }
  if (OTHER_VERSION.test(message)) return { kind: "otherVersion" };
  return loaded ? null : { kind: "unknown", text: message.trim() };
}
