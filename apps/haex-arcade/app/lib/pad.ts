/** A gamepad as the set of its active controls, named as in the standard layout. */
import type { PadControl } from "./layout";

/** A stick counts as pushed from this far on, like the four directions of an arcade stick. */
const DEAD_ZONE = 0.5;

/** The answers of the set-up: standard button to what this gamepad has in its place. */
export type PadAnswers = Partial<Record<number, PadControl>>;

export interface PadState {
  mapping: string;
  buttons: readonly { pressed: boolean }[];
  axes: readonly number[];
}

export const controlId = (control: PadControl) =>
  "button" in control ? `b${control.button}` : `a${control.axis}${control.sign > 0 ? "+" : "-"}`;

/** The control with this id, which `controlId` made. */
export function controlOf(id: string): PadControl {
  const number = parseInt(id.slice(1));
  return id.startsWith("b") ? { button: number } : { axis: number, sign: id.endsWith("+") ? 1 : -1 };
}

const active = (pad: PadState, control: PadControl) =>
  "button" in control
    ? Boolean(pad.buttons[control.button]?.pressed)
    : (pad.axes[control.axis] ?? 0) * control.sign > DEAD_ZONE;

/** The controls as a gamepad with the standard layout, for whoever reads only those. */
export const asStandardPad = ({ index, controls, axes }: { index: number; controls: ReadonlySet<string>; axes: readonly number[] }) => ({
  index,
  mapping: "standard",
  buttons: Array.from({ length: 17 }, (_, button) => ({ pressed: controls.has(`b${button}`) })),
  // How far the stick is pushed decides which way a slanted one means.
  axes: [0, 1].map((axis) => (controls.has(`a${axis}+`) || controls.has(`a${axis}-`) ? axes[axis]! : 0)),
});

/** Null for a gamepad without the standard layout that was not set up yet. */
export function readPad(pad: PadState, answers?: PadAnswers): Set<string> | null {
  const controls = new Set<string>();
  if (answers) {
    for (const [standard, control] of Object.entries(answers)) {
      if (control && active(pad, control)) controls.add(`b${standard}`);
    }
    return controls;
  }
  if (pad.mapping !== "standard") return null;
  pad.buttons.forEach((button, index) => button.pressed && controls.add(`b${index}`));
  pad.axes.forEach((value, axis) => {
    if (Math.abs(value) > DEAD_ZONE) controls.add(controlId({ axis, sign: value > 0 ? 1 : -1 }));
  });
  return controls;
}
