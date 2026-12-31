/** Actions and which key or gamepad control has them (contracts/controls.md). */
import { controlId } from "./pad";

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

export type Binding = Key | PadControl;

/** What a layout has assignments for: the keyboard of player 1, and a gamepad for each player. */
export const DEVICES = ["keys", "pad1", "pad2"] as const;
export type Device = (typeof DEVICES)[number];
export const PAD_OF = ["pad1", "pad2"] as const satisfies Record<Player, Device>;

/** Null for an action whose key or control was given to another one. */
export interface Layout {
  keys: Record<Action, Key | null>;
  pad1: Record<Action, PadControl | null>;
  pad2: Record<Action, PadControl | null>;
}

/** Only what differs from the level below. */
export type LayoutChanges = { [D in Device]?: Partial<Layout[D]> };

const key = (code: string, label: string): Key => ({ code, label });

const DEFAULT_PAD: Record<Action, PadControl> = {
  up: { button: 12 }, down: { button: 13 }, left: { button: 14 }, right: { button: 15 },
  button1: { button: 0 }, button2: { button: 1 }, button3: { button: 2 },
  button4: { button: 3 }, button5: { button: 4 }, button6: { button: 5 },
  coin: { button: 8 }, start: { button: 9 },
};

export const DEFAULT_LAYOUT: Layout = {
  keys: {
    up: key("ArrowUp", "↑"), down: key("ArrowDown", "↓"), left: key("ArrowLeft", "←"), right: key("ArrowRight", "→"),
    button1: key("KeyA", "A"), button2: key("KeyS", "S"), button3: key("KeyD", "D"),
    button4: key("KeyQ", "Q"), button5: key("KeyW", "W"), button6: key("KeyE", "E"),
    coin: key("Digit5", "5"), start: key("Digit1", "1"),
  },
  pad1: DEFAULT_PAD,
  pad2: DEFAULT_PAD,
};

/** Defaults, then the general changes, then those for the game; each level replaces single actions. */
export function layoutInEffect(...changes: (LayoutChanges | undefined)[]): Layout {
  return changes.reduce<Layout>(
    (layout, change) => ({
      keys: { ...layout.keys, ...change?.keys },
      pad1: { ...layout.pad1, ...change?.pad1 },
      pad2: { ...layout.pad2, ...change?.pad2 },
    }),
    DEFAULT_LAYOUT,
  );
}

/** The actions of a key press; more than one if a game and the general layout use the same key. */
export const actionsOfKey = (layout: Layout, code: string): Action[] => ACTIONS.filter((action) => layout.keys[action]?.code === code);

const bindingId = (binding: Binding | null | undefined) => (binding ? ("code" in binding ? binding.code : controlId(binding)) : null);

/** Whether two assignments are the same key or control, or both none. */
export const sameBinding = (a: Binding | null | undefined, b: Binding | null | undefined) => bindingId(a) === bindingId(b);

/** The other actions that already have a key or control. */
export function usedBy(layout: Layout, device: Device, binding: Binding | null, except: Action): Action[] {
  const id = bindingId(binding);
  return id === null ? [] : ACTIONS.filter((action) => action !== except && bindingId(layout[device][action]) === id);
}

/**
 * The changes of one level after `binding` went to `action`, taken from every action that had it.
 * `below` is the layout without this level; what equals it is not kept.
 */
export function assign(below: Layout, changes: LayoutChanges, device: Device, action: Action, binding: Binding): LayoutChanges {
  const next: Partial<Record<Action, Binding | null>> = { ...changes[device], [action]: binding };
  for (const other of usedBy(layoutInEffect(below, changes), device, binding, action)) next[other] = null;
  const kept = Object.entries(next).filter(([name, value]) => !sameBinding(value, below[device][name as Action]));
  const { [device]: _, ...others } = changes;
  return kept.length ? { ...others, [device]: Object.fromEntries(kept) } : others;
}

/** The game's own names of its controls, from the lines "port, number, name" of the core. */
export function controlNames(text: string): Record<Player, Partial<Record<Action, string>>> {
  const names: Record<Player, Partial<Record<Action, string>>> = { 0: {}, 1: {} };
  for (const line of text.split("\n")) {
    const [port, id, name] = line.split("\t");
    const action = ACTIONS.find((action) => String(LIBRETRO_ID[action]) === id);
    if (action && name && (port === "0" || port === "1")) names[Number(port) as Player][action] = name;
  }
  return names;
}

/** These belong to haex-vault, the page or the menu; on macOS Caps Lock reports no release. */
const RESERVED = /^(Control|Alt|Meta|OS)(Left|Right)?$|^(Tab|Escape|CapsLock)$/;
const LABELS: Record<string, string> = {
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Space: "␣", Enter: "↵", Backspace: "⌫", ShiftLeft: "⇧ L", ShiftRight: "⇧ R",
};

/** The key of a press, or null if it cannot be assigned. */
export function keyOf(event: { code: string; key: string }): Key | null {
  const { code } = event;
  if (!code || code === "Unidentified" || RESERVED.test(code)) return null;
  const upper = event.key.toUpperCase();
  const seen = event.key.length === 1 && upper.length === 1 ? upper : event.key.length === 1 ? event.key : code;
  return { code, label: LABELS[code] ?? (code.startsWith("Numpad") ? `Num ${event.key}` : seen) };
}

/** The left stick always moves, so it takes no other action. */
export const isAssignable = (control: PadControl) => "button" in control || control.axis > 1;
