/** Actions and which key or gamepad control has them (contracts/controls.md). */

export const DIRECTIONS = ["up", "down", "left", "right"] as const;
export const ACTIONS = [...DIRECTIONS, "button1", "button2", "button3", "button4", "button5", "button6", "coin", "start"] as const;
export type Action = (typeof ACTIONS)[number];
export type Player = 0 | 1;

/** The libretro button that the core reads for each action, in its default layout. */
export const LIBRETRO_ID: Record<Action, number> = {
  up: 4, down: 5, left: 6, right: 7,
  button1: 0, button2: 8, button3: 1, button4: 9, button5: 10, button6: 11,
  coin: 2, start: 3,
};

/** A key by its place, with the letter seen when it was assigned. */
export interface Key {
  code: string;
  label: string;
}

/** A control of the standard gamepad layout. The left stick always moves as well. */
export type PadControl = { button: number } | { axis: number; sign: 1 | -1 };

export interface Layout {
  keys: Record<Action, Key>;
  pad: Record<Action, PadControl>;
}

/** Only what differs from the level below. */
export interface LayoutChanges {
  keys?: Partial<Record<Action, Key>>;
  pad?: Partial<Record<Action, PadControl>>;
}

const key = (code: string, label: string): Key => ({ code, label });

export const DEFAULT_LAYOUT: Layout = {
  keys: {
    up: key("ArrowUp", "↑"), down: key("ArrowDown", "↓"), left: key("ArrowLeft", "←"), right: key("ArrowRight", "→"),
    button1: key("KeyA", "A"), button2: key("KeyS", "S"), button3: key("KeyD", "D"),
    button4: key("KeyQ", "Q"), button5: key("KeyW", "W"), button6: key("KeyE", "E"),
    coin: key("Digit5", "5"), start: key("Digit1", "1"),
  },
  pad: {
    up: { button: 12 }, down: { button: 13 }, left: { button: 14 }, right: { button: 15 },
    button1: { button: 0 }, button2: { button: 1 }, button3: { button: 2 },
    button4: { button: 3 }, button5: { button: 4 }, button6: { button: 5 },
    coin: { button: 8 }, start: { button: 9 },
  },
};

/** Defaults, then the general changes, then those for the game; each level replaces single actions. */
export function layoutInEffect(...changes: (LayoutChanges | undefined)[]): Layout {
  return changes.reduce<Layout>(
    (layout, change) => ({ keys: { ...layout.keys, ...change?.keys }, pad: { ...layout.pad, ...change?.pad } }),
    DEFAULT_LAYOUT,
  );
}

/** The action of a key press, if any. */
export function actionOfKey(layout: Layout, code: string): Action | undefined {
  return ACTIONS.find((action) => layout.keys[action].code === code);
}
