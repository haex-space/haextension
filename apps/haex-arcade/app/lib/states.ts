/** Saved states of a game (data model, `states`; FR-019 to FR-021). */
import { CORE_COMMIT } from "./engine/core";

/** Slot 0 is the automatic state. */
export const AUTO_SLOT = 0;
export const SLOTS = [1, 2, 3, 4, 5] as const;
export type Slot = typeof AUTO_SLOT | (typeof SLOTS)[number];

/** Above this a state is refused rather than synced (research R-10). */
export const MAX_PACKED_BYTES = 8 * 1024 * 1024;

/** A saved state without its data, which is read for one state at a time. */
export interface SavedState {
  slot: Slot;
  /** PNG as base64, in the game's own resolution and not turned. */
  picture: string;
  coreVersion: string;
  /** ISO time. */
  savedAt: string;
}

export class StateTooLargeError extends Error {
  constructor(readonly bytes: number) {
    super(`The state has ${bytes} bytes packed, more than ${MAX_PACKED_BYTES}.`);
    this.name = "StateTooLargeError";
  }
}

/** Another device replaced the state with one of its build of the core. */
export class OtherVersionError extends Error {}

/** The same slot saved on two devices is one row. */
export const stateId = (system: string, game: string, slot: Slot) => `${system}:${game}:${slot}`;

export async function packState(state: Uint8Array<ArrayBuffer>, limit = MAX_PACKED_BYTES): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([state]).stream().pipeThrough(new CompressionStream("gzip"));
  const packed = new Uint8Array(await new Response(stream).arrayBuffer());
  if (packed.length > limit) throw new StateTooLargeError(packed.length);
  return packed;
}

/** A state of another build of the core may break the game, so it is not loaded. */
export const mayLoad = (state: Pick<SavedState, "coreVersion">) => state.coreVersion === CORE_COMMIT;

/** The slots in order, null for an empty one. */
export const bySlot = (states: readonly SavedState[]) => SLOTS.map((slot) => ({ slot, state: states.find((state) => state.slot === slot) ?? null }));

/** The slot before or after, around the ends. */
export function stepSlot(slot: Slot, by: 1 | -1): Slot {
  const at = SLOTS.findIndex((other) => other === slot);
  return SLOTS[(at + by + SLOTS.length) % SLOTS.length]!;
}
