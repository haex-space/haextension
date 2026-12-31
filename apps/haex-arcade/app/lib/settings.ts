/** The values of `local_settings_no_sync` (data model), read tolerantly. */
import { ACTIONS, DEVICES, type LayoutChanges, type PadControl } from "./layout";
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

function isControl(value: unknown): value is PadControl {
  const control = value as { button?: unknown; axis?: unknown; sign?: unknown } | null;
  return Number.isInteger(control?.button) || (Number.isInteger(control?.axis) && (control?.sign === 1 || control?.sign === -1));
}

function isKey(value: unknown) {
  const key = value as { code?: unknown; label?: unknown } | null;
  return typeof key?.code === "string" && key.code !== "" && typeof key.label === "string";
}

/** An assignment that cannot be used is left out, so the level below applies. */
export function parseLayout(text: string | null | undefined): LayoutChanges {
  const value = parse(text) as Partial<Record<string, Record<string, unknown> | null>> | null;
  return Object.fromEntries(
    DEVICES.flatMap((device) => {
      const valid = device === "keys" ? isKey : isControl;
      const entries = ACTIONS.flatMap((action) => {
        const binding = value?.[device]?.[action];
        return binding === null || valid(binding) ? [[action, binding]] : [];
      });
      return entries.length ? [[device, Object.fromEntries(entries)]] : [];
    }),
  );
}

/** The answers of a gamepad set-up, or null if there are none that can be used. */
export function parsePadAnswers(text: string | null | undefined): PadAnswers | null {
  const value = parse(text);
  if (typeof value !== "object" || value === null) return null;
  const valid = Object.entries(value).filter(([, control]) => isControl(control));
  return valid.length ? Object.fromEntries(valid) : null;
}
