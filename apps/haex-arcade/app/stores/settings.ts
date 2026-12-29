import { eq } from "drizzle-orm";
import { localSettings } from "~/database/schemas";
import type { PadAnswers } from "~/lib/pad";
import { DEFAULT_SOUND, parseFolder, parsePadAnswers, parseSound, type SoundSettings } from "~/lib/settings";

/** The settings of this device (data model, `local_settings_no_sync`). */
export const useSettingsStore = defineStore("settings", () => {
  const vault = useHaexVaultStore();
  const folder = ref<string | null>(null);
  const sound = ref<SoundSettings>({ ...DEFAULT_SOUND });
  let loading: Promise<void> | null = null;
  /** By gamepad id, the answers of its set-up; null if it has none, absent while not read. */
  const pads = shallowRef<Record<string, PadAnswers | null>>({});
  const reading = new Set<string>();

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

  async function loadPadAsync(id: string) {
    if (id in pads.value || reading.has(id)) return;
    reading.add(id);
    try {
      const answers = parsePadAnswers(await readAsync(`pad:${id}`));
      pads.value = { ...pads.value, [id]: answers };
    } catch (error) {
      // Not read again, as the frame loop asks all the time; the set-up is asked anew instead.
      pads.value = { ...pads.value, [id]: null };
      throw error;
    } finally {
      reading.delete(id);
    }
  }

  async function setPadAsync(id: string, answers: PadAnswers) {
    // In effect at once, so the gamepad works even if it cannot be saved.
    pads.value = { ...pads.value, [id]: answers };
    await writeAsync(`pad:${id}`, answers);
  }

  return { folder, sound, pads, loadAsync, setFolderAsync, setSoundAsync, loadPadAsync, setPadAsync };
});
