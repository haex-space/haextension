/** Asks a gamepad without the standard layout for each control in turn (FR-016). */
import type { PadControl } from "./layout";
import type { PadAnswers, PadState } from "./pad";

/** The controls asked for, as buttons of the standard layout, in the order of the questions. */
export const CONTROLS = [12, 13, 14, 15, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

/**
 * Only a direction may be an axis. A trigger that is one can rest at either end and read 0 until it is
 * touched, which cannot be told from being held; it is skipped, and nothing it does disturbs the set-up.
 */
const DIRECTIONS: readonly number[] = [12, 13, 14, 15];

const THRESHOLD = 0.5;
/** A button held this long skips the control asked for. */
const SKIP_MS = 1000;

export function createPadSetup() {
  const answers: PadAnswers = {};
  let step = 0;
  /** Where the axes rest; a trigger may rest at one end. */
  let rest: number[] | null = null;
  let held: { control: PadControl; since: number; spent: boolean } | null = null;

  function active(pad: PadState): PadControl | null {
    const button = pad.buttons.findIndex(({ pressed }) => pressed);
    if (button >= 0) return { button };
    if (!DIRECTIONS.includes(CONTROLS[step]!)) return null;
    const axis = pad.axes.findIndex((value, i) => Math.abs(value) > THRESHOLD && Math.abs(value - rest![i]!) > THRESHOLD);
    return axis < 0 ? null : { axis, sign: pad.axes[axis]! > 0 ? 1 : -1 };
  }

  return {
    /** `step` is the index into `CONTROLS` asked for now; all are done when it reaches their number. */
    read(pad: PadState, now: number) {
      const first = !rest;
      rest ??= [...pad.axes];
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
