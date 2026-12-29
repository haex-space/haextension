import { drizzle } from "drizzle-orm/sqlite-proxy";
import { describe, expect, it, vi } from "vitest";
import { ref, shallowRef, type Ref, type ShallowRef } from "vue";
import type { FolderState } from "~/lib/folder";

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
};
const usePlaysStore = (await import("./plays")).usePlaysStore as unknown as () => {
  recent: ShallowRef<string[]>;
  markAsync(game: string): Promise<void>;
  loadAsync(): Promise<void>;
};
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
