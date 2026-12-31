import { arrayBufferToBase64, base64ToArrayBuffer } from "@haex-space/vault-sdk";
import { getTableName } from "drizzle-orm";
import { gameData } from "~/database/schemas";
import type { GameDataKind } from "~/lib/engine/gameData";
import { SYSTEM } from "~/lib/library";
import { upsert } from "~/lib/upsert";

const TABLE = getTableName(gameData);

/** What games store themselves, such as high scores (FR-022). */
export const useGameDataStore = defineStore("gameData", () => {
  const vault = useHaexVaultStore();

  async function readAsync(game: string): Promise<Map<GameDataKind, Uint8Array>> {
    await vault.initializeAsync();
    const rows = await vault.client.database.query<[GameDataKind, string]>(`SELECT kind, data FROM "${TABLE}" WHERE system = ? AND game = ?`, [SYSTEM, game]);
    return new Map(rows.map(([kind, data]) => [kind, base64ToArrayBuffer(data)]));
  }

  async function saveAsync(game: string, kind: GameDataKind, data: Uint8Array) {
    await vault.initializeAsync();
    await vault.client.database.execute(
      ...upsert(TABLE, {
        id: `${SYSTEM}:${game}:${kind}`,
        system: SYSTEM,
        game,
        kind,
        data: { $bytes: arrayBufferToBase64(data) },
        saved_at: new Date().toISOString(),
      }),
    );
  }

  return { readAsync, saveAsync };
});
