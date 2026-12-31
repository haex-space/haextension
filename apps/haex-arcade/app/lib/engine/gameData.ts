/** The files a game keeps itself: high scores and settings (data model, `game_data`; FR-022). */
import type { Player } from "./player";

export const GAME_DATA_KINDS = ["nvram", "hi", "cfg"] as const;
export type GameDataKind = (typeof GAME_DATA_KINDS)[number];

const EXTENSION: Record<GameDataKind, string> = { nvram: "nv", hi: "hi", cfg: "cfg" };

const same = (a: Uint8Array | undefined, b: Uint8Array) => a?.length === b.length && a.every((byte, index) => byte === b[index]);

/** Puts the stored files where the core looks for them, and tells later which ones it changed. */
export function createGameData(player: Pick<Player, "read" | "write">, game: string, stored: ReadonlyMap<GameDataKind, Uint8Array>) {
  const known = new Map(stored);
  const path = (kind: GameDataKind) => `/save/mame2003-plus/${kind}/${game}.${EXTENSION[kind]}`;
  for (const [kind, data] of stored) player.write(path(kind), data);

  return {
    /** The last content of this kind was not stored, so it counts as changed again. */
    forget: (kind: GameDataKind) => void known.delete(kind),
    /** The files whose content is new since the last call. An empty `hi` is one the core has not filled yet. */
    changed(kinds: readonly GameDataKind[] = GAME_DATA_KINDS): [GameDataKind, Uint8Array][] {
      return kinds.flatMap((kind) => {
        const data = player.read(path(kind));
        if (!data || (kind === "hi" && !data.length) || same(known.get(kind), data)) return [];
        known.set(kind, data);
        return [[kind, data] as [GameDataKind, Uint8Array]];
      });
    },
  };
}

export type GameData = ReturnType<typeof createGameData>;
