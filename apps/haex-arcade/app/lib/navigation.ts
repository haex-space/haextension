/** Operating lists and menus by gamepad (contracts/controls.md, "In menus and lists"). */

export type Direction = "up" | "down" | "left" | "right";
/** The key a control stands for; "Search" and "Controls" have none. */
export type NavigationKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight" | "Enter" | "Escape" | "PageUp" | "PageDown" | "Search" | "Controls";

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The index of the element to go to from `from`, or null if there is none in that direction. */
export function nextElement(boxes: readonly Box[], from: Box, direction: Direction): number | null {
  const vertical = direction === "up" || direction === "down";
  const sign = direction === "down" || direction === "right" ? 1 : -1;
  /** Where a box starts and ends along the way, and across it. */
  const spans = ({ left, top, width, height }: Box) => {
    const [x, y] = [[left, left + width], [top, top + height]] as [number, number][];
    return vertical ? { along: y!, across: x! } : { along: x!, across: y! };
  };
  const middle = ([start, end]: [number, number]) => (start + end) / 2;
  const start = spans(from);
  let best: { index: number; distance: number } | null = null;
  boxes.forEach((box, index) => {
    const { along, across } = spans(box);
    const ahead = (middle(along) - middle(start.along)) * sign;
    const gap = Math.max(0, across[0] - start.across[1], start.across[0] - across[1]);
    // Left and right stay in the row, so they do not wander up or down.
    if (ahead <= 0 || (!vertical && gap > 0)) return;
    // Lying beside counts double; among those straight ahead the middles decide.
    const distance = ahead + 2 * gap + Math.abs(middle(across) - middle(start.across)) / 10;
    if (!best || distance < best.distance) best = { index, distance };
  });
  return (best as { index: number } | null)?.index ?? null;
}

const KEYS: [controls: string[], key: NavigationKey, repeats: boolean][] = [
  [["b12", "a1-"], "ArrowUp", true],
  [["b14", "a0-"], "ArrowLeft", true],
  [["b15", "a0+"], "ArrowRight", true],
  [["b13", "a1+"], "ArrowDown", true],
  [["b0"], "Enter", false],
  [["b1"], "Escape", false],
  [["b2"], "Controls", false],
  [["b3"], "Search", false],
  [["b4"], "PageUp", true],
  [["b5"], "PageDown", true],
];

const DELAY_MS = 400;
const REPEAT_MS = 100;

/** Turns the held controls of all gamepads into key presses, with repeat. */
export function createPadKeys() {
  /** When each held key is due again. */
  const held = new Map<NavigationKey, number>();
  return {
    read(controls: ReadonlySet<string>, now: number): NavigationKey[] {
      return KEYS.flatMap(([names, key, repeats]) => {
        if (!names.some((name) => controls.has(name))) {
          held.delete(key);
          return [];
        }
        const due = held.get(key);
        if (due !== undefined && (!repeats || now < due)) return [];
        held.set(key, now + (due === undefined ? DELAY_MS : REPEAT_MS));
        return [key];
      });
    },
  };
}
