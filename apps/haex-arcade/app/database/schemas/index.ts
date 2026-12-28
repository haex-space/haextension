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
