import { arrayBufferToBase64, base64ToArrayBuffer, HAEXTENSION_EVENTS, type HaexHubEvent, type SyncTablesUpdatedEvent } from "@haex-space/vault-sdk";
import { getTableName } from "drizzle-orm";
import { states } from "~/database/schemas";
import { CORE_COMMIT } from "~/lib/engine/core";
import { SYSTEM } from "~/lib/library";
import { mayLoad, OtherVersionError, stateId, type SavedState, type Slot } from "~/lib/states";
import { upsert } from "~/lib/upsert";

const TABLE = getTableName(states);

/** The saved states of one game at a time (FR-019 to FR-021, FR-023). */
export const useStatesStore = defineStore("states", () => {
  const vault = useHaexVaultStore();
  const game = ref<string | null>(null);
  const saved = shallowRef<SavedState[]>([]);
  let latest = 0;
  let listening = false;

  /** States another device saved appear without opening the game anew. */
  function listen() {
    if (listening) return;
    listening = true;
    vault.client.on(HAEXTENSION_EVENTS.SYNC_TABLES_UPDATED, (event: HaexHubEvent) => {
      if (game.value && (event as SyncTablesUpdatedEvent).data.tables.includes(TABLE)) refreshAsync(game.value);
    });
  }

  /** Everything but `data`, which can be large: an answer of the host is limited. */
  async function loadAsync(name: string) {
    const load = ++latest;
    if (game.value !== name) saved.value = [];
    game.value = name;
    await vault.initializeAsync();
    listen();
    const rows = await vault.client.database.query<[Slot, string, string, string]>(
      `SELECT slot, picture, core_version, saved_at FROM "${TABLE}" WHERE system = ? AND game = ?`,
      [SYSTEM, name],
    );
    if (load === latest) saved.value = rows.map(([slot, picture, coreVersion, savedAt]) => ({ slot, picture, coreVersion, savedAt }));
  }

  /** After a change that has succeeded: shown at once, whatever becomes of the reading. */
  async function changedAsync(name: string, slot: Slot, state?: SavedState) {
    if (game.value === name) saved.value = [...saved.value.filter((other) => other.slot !== slot), ...(state ? [state] : [])];
    await refreshAsync(name);
  }

  async function refreshAsync(name: string) {
    if (game.value !== name) return;
    await loadAsync(name).catch((error: unknown) => console.error("[haex-arcade] The saved states cannot be read:", error));
  }

  /** The packed data of one state. Its version is checked again, as a sync can replace it unseen. */
  async function readAsync(name: string, slot: Slot): Promise<Uint8Array<ArrayBuffer>> {
    await vault.initializeAsync();
    const [row] = await vault.client.database.query<[string, string]>(`SELECT data, core_version FROM "${TABLE}" WHERE id = ?`, [stateId(SYSTEM, name, slot)]);
    if (!row) throw new Error("The state is not there any more.");
    const [data, coreVersion] = row;
    if (!mayLoad({ coreVersion })) {
      await refreshAsync(name);
      throw new OtherVersionError();
    }
    return base64ToArrayBuffer(data);
  }

  async function saveAsync(name: string, slot: Slot, packed: Uint8Array, picture: Uint8Array) {
    await vault.initializeAsync();
    const state: SavedState = { slot, picture: arrayBufferToBase64(picture), coreVersion: CORE_COMMIT, savedAt: new Date().toISOString() };
    await vault.client.database.execute(
      ...upsert(TABLE, {
        id: stateId(SYSTEM, name, slot),
        system: SYSTEM,
        game: name,
        slot,
        data: { $bytes: arrayBufferToBase64(packed) },
        picture: { $bytes: state.picture },
        core_version: state.coreVersion,
        saved_at: state.savedAt,
      }),
    );
    await changedAsync(name, slot, state);
  }

  async function removeAsync(name: string, slot: Slot) {
    await vault.initializeAsync();
    await vault.client.database.execute(`DELETE FROM "${TABLE}" WHERE id = ?`, [stateId(SYSTEM, name, slot)]);
    await changedAsync(name, slot);
  }

  return { saved, loadAsync, readAsync, saveAsync, removeAsync };
});
