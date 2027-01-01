/** The connected gamepads from reading to reading: players, and what may count (FR-013). */
import type { Player } from "./layout";
import { readPad, type PadAnswers, type PadState } from "./pad";

export interface PadRead {
  index: number;
  /** Tells a gamepad from another one that took its index. */
  id: string;
  /** Null until this gamepad was pressed, and for a third one. */
  player: Player | null;
  controls: Set<string>;
  /** How far its sticks are pushed. */
  axes: readonly number[];
}

export type Pad = PadState & { index: number; id: string };

export function createGamepads() {
  const known = new Map<number, { id: string; player: Player | null; ignored: Set<string> }>();
  /** Gamepads that are connected but cannot be read yet. */
  const unreadable = new Set<string>();
  /** Set by a suspension: what is held at the next reading does not count. */
  let fresh = false;

  return {
    /** The gamepad this player has, or the one that is left for them. */
    idOf(player: Player): string | undefined {
      const pads = [...known.values()];
      return (pads.find((pad) => pad.player === player) ?? pads.find((pad) => pad.player === null))?.id;
    },
    /** For the time the page does not read, and when the screen changes. */
    suspend() {
      fresh = true;
    },
    read(pads: readonly (Pad | null)[], answersOf?: (id: string) => PadAnswers | null | undefined): PadRead[] {
      const present = pads.filter((pad) => pad !== null);
      for (const [index, { id }] of known) {
        if (!present.some((pad) => pad.index === index && pad.id === id)) known.delete(index);
      }
      const reads = present.flatMap((pad) => {
        const controls = readPad(pad, (pad.mapping !== "standard" && answersOf?.(pad.id)) || undefined);
        const key = `${pad.index}:${pad.id}`;
        if (!controls) {
          unreadable.add(key);
          return [];
        }
        let state = known.get(pad.index);
        if (!state) known.set(pad.index, (state = { id: pad.id, player: null, ignored: new Set() }));
        // What is held when its set-up arrives was not pressed for this screen.
        if (unreadable.delete(key) || fresh) state.ignored = new Set(controls);
        for (const control of state.ignored) {
          if (controls.has(control)) controls.delete(control);
          else state.ignored.delete(control);
        }
        if (state.player === null && controls.size) {
          const taken = [...known.values()].map((other) => other.player);
          state.player = ([0, 1] as const).find((player) => !taken.includes(player)) ?? null;
        }
        return [{ index: pad.index, id: pad.id, player: state.player, controls, axes: [...pad.axes] }];
      });
      fresh = false;
      return reads;
    },
  };
}
