import type { SqliteRemoteDatabase } from "drizzle-orm/sqlite-proxy";
import * as schema from "~/database/schemas";

const migrationFiles = import.meta.glob("../database/migrations/*.sql", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** The connection to haex-vault: registers the migrations and hands out the database. */
export const useHaexVaultStore = defineStore("haexvault", () => {
  const nuxtApp = useNuxtApp();
  const orm = shallowRef<SqliteRemoteDatabase<typeof schema> | null>(null);
  const isReady = ref(false);
  let initializing: Promise<void> | null = null;

  const getHaexVault = () => {
    const haexVault = nuxtApp.$haexVault;
    if (!haexVault) throw new Error("HaexVault plugin not available.");
    return haexVault;
  };

  async function registerMigrationsAsync() {
    const { client } = getHaexVault();
    const migrations = Object.entries(migrationFiles).map(([path, content]) => ({
      name: path.split("/").pop()!.replace(".sql", ""),
      sql: content as string,
    }));
    await client.registerMigrationsAsync(client.extensionInfo!.version, migrations);
  }

  function initializeAsync(): Promise<void> {
    initializing ??= (async () => {
      const { client } = getHaexVault();
      client.onSetup(registerMigrationsAsync);
      orm.value = client.initializeDatabase(schema);
      await client.setupComplete();
      isReady.value = true;
    })();
    return initializing;
  }

  return {
    get client() {
      return getHaexVault().client;
    },
    get state() {
      return getHaexVault().state;
    },
    orm,
    isReady,
    initializeAsync,
  };
});
