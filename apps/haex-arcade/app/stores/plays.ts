import { desc, eq } from "drizzle-orm";
import { plays } from "~/database/schemas";
import { SYSTEM } from "~/lib/library";

/** The games played last (FR-007). */
export const usePlaysStore = defineStore("plays", () => {
  const vault = useHaexVaultStore();
  /** Names of games, the one played last first. */
  const recent = shallowRef<string[]>([]);

  async function database() {
    await vault.initializeAsync();
    return vault.orm!;
  }

  async function loadAsync() {
    const orm = await database();
    const rows = await orm.select().from(plays).where(eq(plays.system, SYSTEM)).orderBy(desc(plays.lastPlayedAt));
    // A game started while this read ran is newer than what it found.
    recent.value = [...new Set([...recent.value, ...rows.map((row) => row.game)])];
  }

  async function markAsync(game: string) {
    recent.value = [game, ...recent.value.filter((name) => name !== game)];
    const orm = await database();
    const row = { id: `${SYSTEM}:${game}`, system: SYSTEM, game, lastPlayedAt: new Date().toISOString() };
    // Not one upsert: haex-vault's SQL parser refuses the conflict column drizzle names.
    await orm.insert(plays).values(row).onConflictDoNothing();
    await orm.update(plays).set({ lastPlayedAt: row.lastPlayedAt }).where(eq(plays.id, row.id));
  }

  return { recent, loadAsync, markAsync };
});
