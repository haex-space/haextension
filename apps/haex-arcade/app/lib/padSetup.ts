/** Asks a gamepad without the standard layout for each control in turn (FR-016). */
import type { PadControl } from "./layout";
import type { PadAnswers, PadState } from "./pad";

/** The controls asked for, as buttons of the standard layout, in the order of the questions. */
export const CONTROLS = [12, 13, 14, 15, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

const THRESHOLD = 0.5;
/** A button held this long skips the control asked for. */
const SKIP_MS = 1000;

export function createPadSetup() {
  const answers: PadAnswers = {};
  let step = 0;
  /** Where the axes rest; a trigger may rest at one end. */
  let rest: number[] | null = null;
  let held: { control: PadControl; since: number; spent: boolean } | null = null;
  /** The end a held axis is at, and whether it was at the other one before. */
  let end: { sign: 1 | -1; since: number; swung: boolean } | null = null;

  /**
   * A trigger can read 0 until it is touched and rest at one end from then on, so it seems held forever.
   * It is let go when it stays at the other end, or when the person goes on with a button.
   */
  function findRest(pad: PadState, now: number) {
    if (!held || !("axis" in held.control)) return void (end = null);
    const { axis } = held.control;
    const value = pad.axes[axis] ?? 0;
    if (Math.abs(value) <= THRESHOLD) return;
    const sign = value > 0 ? 1 : -1;
    if (end?.sign !== sign) end = { sign, since: now, swung: end !== null || sign !== held.control.sign };
    if (pad.buttons.some(({ pressed }) => pressed)) {
      rest![axis] = value;
      held = null;
    } else if (end.swung && now - end.since >= SKIP_MS) {
      rest![axis] = value;
      held.control = { axis, sign: sign > 0 ? -1 : 1 };
    }
  }

  function active(pad: PadState): PadControl | null {
    const button = pad.buttons.findIndex(({ pressed }) => pressed);
    if (button >= 0) return { button };
    const axis = pad.axes.findIndex((value, i) => Math.abs(value) > THRESHOLD && Math.abs(value - rest![i]!) > THRESHOLD);
    return axis < 0 ? null : { axis, sign: pad.axes[axis]! > 0 ? 1 : -1 };
  }

  return {
    /** `step` is the index into `CONTROLS` asked for now; all are done when it reaches their number. */
    read(pad: PadState, now: number) {
      const first = !rest;
      rest ??= [...pad.axes];
      findRest(pad, now);
      const control = active(pad);
      if (first && control) held = { control, since: now, spent: true };
      else if (control && !held) held = { control, since: now, spent: false };
      else if (control && held && !held.spent && "button" in held.control && now - held.since >= SKIP_MS) {
        held.spent = true;
        step++;
      } else if (!control && held) {
        if (!held.spent) answers[CONTROLS[step++]!] = held.control;
        held = null;
      }
      return { step, answers: { ...answers } };
    },
  };
}
