import { isPermissionError } from "@haex-space/vault-sdk";
import { fetchBytes, unpack } from "~/lib/engine/load";
import { readLibrary, type FolderState } from "~/lib/folder";
import { filesOfGame, type Game } from "~/lib/library";

/** The games of the person's folder. */
export const useLibraryStore = defineStore("library", () => {
  const vault = useHaexVaultStore();
  const settings = useSettingsStore();
  const state = shallowRef<FolderState>({ kind: "none" });
  const isLoading = ref(false);
  let table: Promise<Game[]> | null = null;
  let latest = 0;
  let pending = 0;

  /** The core's table of games, built with the engine. */
  function tableAsync(): Promise<Game[]> {
    table ??= fetchBytes(new URL("engine/games.json.gz", document.baseURI).href)
      .then(unpack)
      .then((bytes) => JSON.parse(new TextDecoder().decode(bytes)) as Game[])
      .catch((error) => {
        table = null;
        throw error;
      });
    return table;
  }

  /** `asked`: the person acted, so haex-vault may show its question. */
  async function refreshAsync(asked = true) {
    const refresh = ++latest;
    pending++;
    isLoading.value = true;
    try {
      await settings.loadAsync();
      const { client } = vault;
      const read = await readLibrary(
        settings.folder,
        await tableAsync(),
        {
          isAllowed: (path) => client.permissions.checkFilesystemAsync(path, "read"),
          exists: (path) => client.filesystem.exists(path),
          readDir: (path) => client.filesystem.readDir(path),
          isRefusal: isPermissionError,
        },
        asked,
      );
      // An earlier refresh that ends late would show the folder of before.
      if (refresh === latest) state.value = read;
    } finally {
      isLoading.value = --pending > 0;
    }
  }

  /** The dialog of the system; choosing there allows reading while the frame is open. */
  async function chooseFolderAsync() {
    await vault.initializeAsync();
    const path = await vault.client.filesystem.selectFolder();
    if (!path) return;
    await settings.setFolderAsync(path);
    await refreshAsync();
  }

  /** The files of one game of the list. */
  async function filesAsync(game: Game) {
    if (state.value.kind !== "ready") throw new Error("No folder is open.");
    return filesOfGame(game, state.value.entries, (path) => vault.client.filesystem.readDir(path));
  }

  return { state, isLoading, refreshAsync, chooseFolderAsync, filesAsync, tableAsync };
});
