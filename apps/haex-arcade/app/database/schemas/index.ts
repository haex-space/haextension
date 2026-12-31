import { blob, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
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

/** Saved states, synced; the id is `<system>:<game>:<slot>`, so a slot saved on two devices is one row. */
export const states = sqliteTable(tableName("states"), {
  id: text().primaryKey(),
  system: text().notNull(),
  game: text().notNull(),
  /** 0 is the automatic state. */
  slot: integer().notNull(),
  /** Packed with gzip. */
  data: blob().notNull(),
  /** PNG in the game's own resolution. */
  picture: blob().notNull(),
  coreVersion: text("core_version").notNull(),
  savedAt: text("saved_at").notNull(),
});

/** Files a game keeps itself, such as high scores, synced; the id is `<system>:<game>:<kind>`. */
export const gameData = sqliteTable(tableName("game_data"), {
  id: text().primaryKey(),
  system: text().notNull(),
  game: text().notNull(),
  kind: text().notNull(),
  data: blob().notNull(),
  savedAt: text("saved_at").notNull(),
});
