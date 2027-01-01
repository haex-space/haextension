/** Asks a gamepad without the standard layout for each control in turn (FR-016). */
import type { PadControl } from "./layout";
import type { PadAnswers, PadState } from "./pad";

/** The controls asked for, as buttons of the standard layout, in the order of the questions. */
export const CONTROLS = [12, 13, 14, 15, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

const THRESHOLD = 0.5;
/** Less than this from one reading to the next is no movement. */
const JITTER = 0.05;
/** A button held this long skips the control asked for. */
const SKIP_MS = 1000;
/** After an axis was let go, it passes the middle and may rest beyond it: it counts again once it is still. */
const SETTLE_MS = 100;
/** Nobody holds an axis that long: it rests there. */
const REST_MS = 3000;

interface Held {
  control: PadControl;
  since: number;
  spent: boolean;
  /** The ends its axis was at meanwhile. */
  ends: Set<1 | -1>;
}

export function createPadSetup() {
  const answers: PadAnswers = {};
  let step = 0;
  /**
   * Where the axes rest. A trigger may rest at one end, and may read 0 until it is touched, so this
   * is learnt anew whenever nothing moves.
   */
  let rest: number[] | null = null;
  let last: readonly number[] = [];
  let stillSince = 0;
  /** An axis counts only once it came to rest after the last one was let go. */
  let settled = true;
  let held: Held | null = null;

  function active(pad: PadState): PadControl | null {
    const button = pad.buttons.findIndex(({ pressed }) => pressed);
    if (button >= 0) return { button };
    if (!settled) return null;
    const axis = pad.axes.findIndex((value, i) => Math.abs(value) > THRESHOLD && Math.abs(value - rest![i]!) > THRESHOLD);
    return axis < 0 ? null : { axis, sign: pad.axes[axis]! > 0 ? 1 : -1 };
  }

  function answer(control: PadControl) {
    answers[CONTROLS[step++]!] = control;
  }

  /** Ends the hold of an axis that will not come back to where it was: that reading was not its rest. */
  function findRest(pad: PadState, still: number) {
    if (!held || !("axis" in held.control) || pad.buttons.some(({ pressed }) => pressed)) return;
    const { axis } = held.control;
    const value = pad.axes[axis] ?? 0;
    if (Math.abs(value) <= THRESHOLD) return;
    const end = value > 0 ? 1 : -1;
    held.ends.add(end);
    const swung = held.ends.size > 1 && still >= SKIP_MS;
    if (!swung && still < REST_MS) return;
    if (swung && !held.spent) answer({ axis, sign: end > 0 ? -1 : 1 });
    rest![axis] = value;
    held = null;
  }

  return {
    /** `step` is the index into `CONTROLS` asked for now; all are done when it reaches their number. */
    read(pad: PadState, now: number) {
      const first = !rest;
      if (first || pad.axes.some((value, i) => Math.abs(value - (last[i] ?? 0)) > JITTER)) stillSince = now;
      last = [...pad.axes];
      rest ??= [...pad.axes];
      const still = now - stillSince;
      findRest(pad, still);
      if (!held && still >= (settled ? SKIP_MS : SETTLE_MS)) {
        rest = [...pad.axes];
        settled = true;
      }

      const control = active(pad);
      const begun = (spent: boolean): Held => ({ control: control!, since: now, spent, ends: new Set("axis" in control! ? [control.sign] : []) });
      if (first && control) held = begun(true);
      else if (control && !held) held = begun(false);
      else if (control && held && !held.spent && "button" in held.control && now - held.since >= SKIP_MS) {
        held.spent = true;
        step++;
      } else if (!control && held) {
        if (!held.spent) answer(held.control);
        if ("axis" in held.control) {
          settled = false;
          stillSince = now;
        }
        held = null;
      }
      return { step, answers: { ...answers } };
    },
  };
}
