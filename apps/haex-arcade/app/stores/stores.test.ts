import { drizzle } from "drizzle-orm/sqlite-proxy";
import { describe, expect, it, vi } from "vitest";
import { ref, shallowRef, type Ref, type ShallowRef } from "vue";
import { CORE_COMMIT } from "~/lib/engine/core";
import type { FolderState } from "~/lib/folder";
import { OtherVersionError } from "~/lib/states";

vi.stubGlobal("ref", ref);
vi.stubGlobal("shallowRef", shallowRef);
vi.stubGlobal("defineStore", (_: string, setup: () => unknown) => setup);
vi.mock("~/lib/engine/load", () => ({ fetchBytes: async () => new TextEncoder().encode("[]"), unpack: async (bytes: Uint8Array) => bytes }));
vi.stubGlobal("document", { baseURI: "http://x/" });

// The stubbed `defineStore` hands out the refs themselves, unlike Pinia's types.
const useHaexVaultStore = (await import("./haexvault")).useHaexVaultStore as unknown as () => {
  isReady: Ref<boolean>;
  initializeAsync(): Promise<void>;
};
const useSettingsStore = (await import("./settings")).useSettingsStore as unknown as () => {
  folder: Ref<string | null>;
  loadAsync(): Promise<void>;
  setFolderAsync(path: string): Promise<void>;
  pads: ShallowRef<Record<string, unknown>>;
  loadPadAsync(id: string): Promise<void>;
  gameLayouts: ShallowRef<Record<string, unknown>>;
  loadGameLayoutAsync(game: string): Promise<void>;
  setLayoutAsync(changes: unknown, game?: string): Promise<void>;
};
const usePlaysStore = (await import("./plays")).usePlaysStore as unknown as () => {
  recent: ShallowRef<string[]>;
  markAsync(game: string): Promise<void>;
  loadAsync(): Promise<void>;
};
type States = {
  saved: ShallowRef<{ slot: number }[]>;
  loadAsync(game: string): Promise<void>;
  readAsync(game: string, slot: number): Promise<Uint8Array>;
  removeAsync(game: string, slot: number): Promise<void>;
  saveAsync(game: string, slot: number, packed: Uint8Array, picture: Uint8Array): Promise<void>;
};
const useStatesStore = (await import("./states")).useStatesStore as unknown as () => States;
const useLibraryStore = (await import("./library")).useLibraryStore as unknown as () => {
  state: ShallowRef<FolderState>;
  isLoading: Ref<boolean>;
  refreshAsync(): Promise<void>;
};

/** A promise the test settles itself. */
function held<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => (resolve = done));
  return { promise, resolve };
}

describe("haexvault store", () => {
  it("registers the migrations again after a failed setup", async () => {
    let hook: () => Promise<void>;
    let setup: Promise<void> | null = null;
    const registerMigrationsAsync = vi.fn().mockRejectedValueOnce(new Error("busy")).mockResolvedValue(undefined);
    const client = {
      extensionInfo: { version: "1" },
      onSetup: vi.fn((fn) => (hook = fn)),
      initializeDatabase: () => ({}),
      // Like the SDK: the first outcome stays, also a failure.
      setupComplete: () => (setup ??= hook()),
      registerMigrationsAsync,
    };
    vi.stubGlobal("useNuxtApp", () => ({ $haexVault: { client } }));
    const store = useHaexVaultStore();
    await expect(store.initializeAsync()).rejects.toThrow("busy");
    await store.initializeAsync();
    expect(registerMigrationsAsync).toHaveBeenCalledTimes(2);
    expect(client.onSetup).toHaveBeenCalledTimes(1);
    expect(store.isReady.value).toBe(true);
  });
});

describe("settings store", () => {
  it("keeps a folder chosen while the settings are still read", async () => {
    const rows = held<{ value: string }[]>();
    const orm = {
      select: () => ({ from: () => ({ where: () => rows.promise }) }),
      insert: () => ({ values: () => ({ onConflictDoNothing: async () => {} }) }),
      update: () => ({ set: () => ({ where: async () => {} }) }),
    };
    vi.stubGlobal("useHaexVaultStore", () => ({ initializeAsync: async () => {}, orm }));
    const store = useSettingsStore();
    const loading = store.loadAsync();
    const writing = store.setFolderAsync("/new");
    rows.resolve([{ value: JSON.stringify("/old") }]);
    await Promise.all([loading, writing]);
    expect(store.folder.value).toBe("/new");
  });
});

describe("settings store, the statements", () => {
  it("writes without naming a conflict column, which haex-vault cannot parse", async () => {
    const statements: string[] = [];
    const orm = drizzle(async (statement) => (statements.push(statement), { rows: [] }));
    vi.stubGlobal("useHaexVaultStore", () => ({ initializeAsync: async () => {}, orm }));
    await useSettingsStore().setFolderAsync("/roms");
    expect(statements.join("; ")).not.toMatch(/on conflict\s*\(/i);
    expect(statements).toHaveLength(2);
    expect(statements[0]).toMatch(/^insert into .* on conflict do nothing$/i);
    expect(statements[1]).toMatch(/^update .* set "value" = \? where /i);
  });
});

describe("settings store, the controls of one game", () => {
  it("are kept under the game's own key, and a late read does not undo a change", async () => {
    const rows = held<{ value: string }[]>();
    const keys: string[] = [];
    const orm = {
      select: () => ({ from: () => ({ where: () => rows.promise }) }),
      insert: () => ({ values: ({ key }: { key: string }) => (keys.push(key), { onConflictDoNothing: async () => {} }) }),
      update: () => ({ set: () => ({ where: async () => {} }) }),
    };
    vi.stubGlobal("useHaexVaultStore", () => ({ initializeAsync: async () => {}, orm }));
    const store = useSettingsStore();
    const reading = store.loadGameLayoutAsync("gridlee");
    const changes = { pad1: { coin: null } };
    await store.setLayoutAsync(changes, "gridlee");
    rows.resolve([]);
    await reading;
    expect(store.gameLayouts.value).toEqual({ gridlee: changes });
    await store.setLayoutAsync({});
    expect(keys).toEqual(["layout:arcade:gridlee", "layout"]);
  });
});

describe("settings store, a gamepad set-up that cannot be read", () => {
  it("is not read again and counts as none", async () => {
    const where = vi.fn().mockRejectedValue(new Error("busy"));
    const orm = { select: () => ({ from: () => ({ where }) }) };
    vi.stubGlobal("useHaexVaultStore", () => ({ initializeAsync: async () => {}, orm }));
    const store = useSettingsStore();
    await expect(store.loadPadAsync("pad")).rejects.toThrow("busy");
    await store.loadPadAsync("pad");
    expect(where).toHaveBeenCalledTimes(1);
    expect(store.pads.value.pad).toBeNull();
  });
});

describe("plays store", () => {
  it("puts the game first and writes without naming a conflict column", async () => {
    const statements: string[] = [];
    const orm = drizzle(async (statement) => (statements.push(statement), { rows: [] }));
    vi.stubGlobal("useHaexVaultStore", () => ({ initializeAsync: async () => {}, orm }));
    const store = usePlaysStore();
    await store.markAsync("pang");
    await store.markAsync("galaga");
    await store.markAsync("pang");
    expect(store.recent.value).toEqual(["pang", "galaga"]);
    expect(statements.join("; ")).not.toMatch(/on conflict\s*\(/i);
    expect(statements).toHaveLength(6);
  });
});

describe("plays store, a game started while the history is read", () => {
  it("stays first", async () => {
    const rows = held<{ game: string }[]>();
    const orm = {
      select: () => ({ from: () => ({ where: () => ({ orderBy: () => rows.promise }) }) }),
      insert: () => ({ values: () => ({ onConflictDoNothing: async () => {} }) }),
      update: () => ({ set: () => ({ where: async () => {} }) }),
    };
    vi.stubGlobal("useHaexVaultStore", () => ({ initializeAsync: async () => {}, orm }));
    const store = usePlaysStore();
    const loading = store.loadAsync();
    await store.markAsync("pang");
    rows.resolve([{ game: "galaga" }, { game: "pang" }]);
    await loading;
    expect(store.recent.value).toEqual(["pang", "galaga"]);
  });
});

describe("states store", () => {
  const setup = () => {
    let changed: (event: unknown) => void = () => {};
    const database = { query: vi.fn(async (_sql: string, _params: unknown[]): Promise<unknown[]> => []), execute: vi.fn(async (_sql: string, _params: unknown[]) => {}) };
    const client = { database, on: vi.fn((_: string, listener: (event: unknown) => void) => (changed = listener)) };
    vi.stubGlobal("useHaexVaultStore", () => ({ initializeAsync: async () => {}, client }));
    return { store: useStatesStore(), database, client, changed: (table: string) => changed({ data: { tables: [table] } }) };
  };

  it("writes a state with one statement that names every column and no qualified one", async () => {
    const { store, database } = setup();
    await store.saveAsync("pang", 2, new Uint8Array([1]), new Uint8Array([2]));
    expect(database.execute).toHaveBeenCalledTimes(1);
    const [sql, params] = database.execute.mock.calls[0]!;
    expect(sql).toMatch(/ON CONFLICT \(id\) DO UPDATE SET system = excluded\.system, game = .* saved_at = excluded\.saved_at$/);
    expect(params.slice(0, 6)).toEqual(["arcade:pang:2", "arcade", "pang", 2, { $bytes: "AQ==" }, { $bytes: "Ag==" }]);
  });

  it("lists without the data, and again when another device saved a state", async () => {
    const { store, database, client, changed } = setup();
    await store.loadAsync("pang");
    const [sql] = database.query.mock.calls[0]!;
    expect(sql).not.toMatch(/\bdata\b/);
    database.query.mockResolvedValue([[1, "cGlj", "v1", "2026-12-31T10:00:00.000Z"]]);
    changed("other");
    expect(database.query).toHaveBeenCalledTimes(1);
    changed(/FROM "(.*?)"/.exec(sql)![1]!);
    await vi.waitFor(() => expect(store.saved.value).toEqual([{ slot: 1, picture: "cGlj", coreVersion: "v1", savedAt: "2026-12-31T10:00:00.000Z" }]));
    await store.loadAsync("pang");
    expect(client.on).toHaveBeenCalledTimes(1);
  });

  it("shows a saved and a deleted state even if the list cannot be read afterwards", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { store, database } = setup();
    await store.loadAsync("pang");
    database.query.mockRejectedValue(new Error("locked"));
    await store.saveAsync("pang", 1, new Uint8Array(1), new Uint8Array(1));
    expect(store.saved.value.map(({ slot }) => slot)).toEqual([1]);
    await store.removeAsync("pang", 1);
    expect(store.saved.value).toEqual([]);
  });

  it("refuses a state another device replaced with one of its version", async () => {
    const { store, database } = setup();
    database.query.mockResolvedValueOnce([["AQ==", CORE_COMMIT]]);
    expect(await store.readAsync("pang", 1)).toHaveLength(1);
    database.query.mockResolvedValueOnce([["AQ==", "other"]]);
    await expect(store.readAsync("pang", 1)).rejects.toBeInstanceOf(OtherVersionError);
  });

  it("says when a state to read is gone", async () => {
    await expect(setup().store.readAsync("pang", 1)).rejects.toThrow("not there");
  });
});

describe("library store", () => {
  it("shows the last refresh, also if an earlier one ends later", async () => {
    const first = held<boolean>();
    let calls = 0;
    const settings = { folder: "/a", loadAsync: async () => {} };
    vi.stubGlobal("useSettingsStore", () => settings);
    vi.stubGlobal("useHaexVaultStore", () => ({
      client: {
        permissions: { checkFilesystemAsync: async () => true },
        filesystem: { exists: () => (calls++ ? Promise.resolve(true) : first.promise), readDir: async () => [] },
      },
    }));
    const store = useLibraryStore();
    const earlier = store.refreshAsync();
    await vi.waitFor(() => expect(calls).toBe(1));
    settings.folder = "/b";
    const later = store.refreshAsync();
    await later;
    expect(store.isLoading.value).toBe(true);
    first.resolve(true);
    await earlier;
    expect(store.state.value).toMatchObject({ kind: "ready", path: "/b" });
    expect(store.isLoading.value).toBe(false);
  });
});
