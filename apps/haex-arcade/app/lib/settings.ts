/** The values of `local_settings_no_sync` (data model), read tolerantly. */
import type { PadAnswers } from "./pad";

export interface SoundSettings {
  volume: number;
  muted: boolean;
}

export const DEFAULT_SOUND: SoundSettings = { volume: 1, muted: false };

function parse(text: string | null | undefined): unknown {
  try {
    return JSON.parse(text ?? "null");
  } catch {
    return null;
  }
}

export function parseFolder(text: string | null | undefined): string | null {
  const value = parse(text);
  return typeof value === "string" && value !== "" ? value : null;
}

/** An invalid field falls back to its default. */
export function parseSound(text: string | null | undefined): SoundSettings {
  const value = parse(text) as Partial<Record<keyof SoundSettings, unknown>> | null;
  const volume = value?.volume;
  const muted = value?.muted;
  return {
    volume: typeof volume === "number" && volume >= 0 && volume <= 1 ? volume : DEFAULT_SOUND.volume,
    muted: typeof muted === "boolean" ? muted : DEFAULT_SOUND.muted,
  };
}

/** The answers of a gamepad set-up, or null if there are none that can be used. */
export function parsePadAnswers(text: string | null | undefined): PadAnswers | null {
  const value = parse(text);
  if (typeof value !== "object" || value === null) return null;
  const valid = Object.entries(value).filter(
    ([, control]) => Number.isInteger(control?.button) || (Number.isInteger(control?.axis) && (control.sign === 1 || control.sign === -1)),
  );
  return valid.length ? Object.fromEntries(valid) : null;
}
