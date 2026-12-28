import { eq } from "drizzle-orm";
import { localSettings } from "~/database/schemas";
import { DEFAULT_SOUND, parseFolder, parseSound, type SoundSettings } from "~/lib/settings";

/** The settings of this device (data model, `local_settings_no_sync`). */
export const useSettingsStore = defineStore("settings", () => {
  const vault = useHaexVaultStore();
  const folder = ref<string | null>(null);
  const sound = ref<SoundSettings>({ ...DEFAULT_SOUND });
  let loading: Promise<void> | null = null;

  async function database() {
    await vault.initializeAsync();
    return vault.orm!;
  }

  async function readAsync(key: string): Promise<string | undefined> {
    const orm = await database();
    const [row] = await orm.select().from(localSettings).where(eq(localSettings.key, key));
    return row?.value;
  }

  async function writeAsync(key: string, value: unknown) {
    const orm = await database();
    const text = JSON.stringify(value);
    // Not one upsert: haex-vault's SQL parser refuses the conflict column drizzle names.
    await orm.insert(localSettings).values({ key, value: text }).onConflictDoNothing();
    await orm.update(localSettings).set({ value: text }).where(eq(localSettings.key, key));
  }

  function loadAsync(): Promise<void> {
    loading ??= (async () => {
      folder.value = parseFolder(await readAsync("folder"));
      sound.value = parseSound(await readAsync("sound"));
    })().catch((error) => {
      // The next call tries again.
      loading = null;
      throw error;
    });
    return loading;
  }

  /** A read that is still on its way must not undo a change. A failed one does not stop it. */
  const afterReadAsync = () => loading?.catch(() => {});

  async function setFolderAsync(path: string) {
    await afterReadAsync();
    await writeAsync("folder", path);
    folder.value = path;
  }

  async function setSoundAsync(value: SoundSettings) {
    await afterReadAsync();
    await writeAsync("sound", value);
    sound.value = value;
  }

  return { folder, sound, loadAsync, setFolderAsync, setSoundAsync };
});
