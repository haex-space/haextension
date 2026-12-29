import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { getTableName } from "@haex-space/vault-sdk";
import manifest from "../../../haextension/manifest.json";
import packageJson from "../../../package.json";

const tableName = (name: string) => getTableName(manifest.publicKey, packageJson.name, name);

/** Folder, volume and layouts of this device; `_no_sync` keeps them out of the sync. */
export const localSettings = sqliteTable(tableName("local_settings_no_sync"), {
  key: text().primaryKey(),
  value: text().notNull(),
});

/** When a game was last played; synced, so it is the same on every device. */
export const plays = sqliteTable(tableName("plays"), {
  id: text().primaryKey(),
  system: text().notNull(),
  game: text().notNull(),
  lastPlayedAt: text("last_played_at").notNull(),
});
