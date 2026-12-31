<script setup lang="ts">
import { Monitor } from "@lucide/vue";
import { useWindowFocus } from "@vueuse/core";
import { unlockAudio } from "#haex-ui/lib/audioUnlock";
import { pressedByGamepad } from "~/composables/useGamepadNavigation";
import type { Game } from "~/lib/library";
import { isPhone } from "~/lib/screen";

/** The list, one running game and the dialogs; on a phone only a notice (FR-030). */
const { t } = useI18n();
const vault = useHaexVaultStore();
const library = useLibraryStore();
const plays = usePlaysStore();
const { saveProblems } = useEngine();

const platform = computed(() => vault.state.context?.platform);
const phone = computed(() => isPhone(platform.value));
const playing = shallowRef<{ game: Game; audio: AudioContext } | null>(null);
/** The row of the list selected last, and what was searched; both stay across a game. */
const selected = ref<string | null>(null);
const query = ref("");
const error = ref<string | null>(null);
const about = ref(false);
const controls = ref(false);
/** The game selected when the controls were opened. */
const controlled = shallowRef<Game>();
// haex-vault does not give the frame the focus, and without it no gamepad is read.
const focused = useWindowFocus();
onMounted(() => window.focus());
// The system's folder dialog cannot be operated or closed by gamepad, so a gamepad does not open it.
const inputMode = useInputMode();
const folderNeedsMouse = ref(false);

async function runAsync(action: () => Promise<void>) {
  error.value = null;
  try {
    await action();
  } catch (cause) {
    console.error("[haex-arcade] The folder cannot be read:", cause);
    error.value = cause instanceof Error ? cause.message : String(cause);
  }
}

function chooseFolder() {
  folderNeedsMouse.value = pressedByGamepad();
  if (!folderNeedsMouse.value) runAsync(library.chooseFolderAsync);
}

function openControls(game?: Game) {
  controlled.value = game;
  controls.value = true;
}

function play(game: Game) {
  // Inside the person's action, or the context may not start.
  playing.value = { game, audio: unlockAudio() };
}

/** Neither keeps the list from opening or a game from running. */
function markPlayed(game: Game) {
  plays.markAsync(game.name).catch((error: unknown) => console.error("[haex-arcade] The game cannot be noted as played:", error));
}

// Nothing is read before the host said where the extension runs.
watch(
  () => vault.state.context,
  (context, previous) => {
    if (!context || previous || phone.value) return;
    runAsync(() => library.refreshAsync(false));
    plays.loadAsync().catch((error: unknown) => console.error("[haex-arcade] The games played last cannot be read:", error));
  },
  { immediate: true },
);
</script>

<template>
  <main class="h-dvh bg-background text-foreground">
    <div v-if="phone" class="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
      <Monitor class="size-10 text-muted-foreground" />
      <p class="max-w-sm">{{ t("needsComputer") }}</p>
    </div>
    <ArcadeGameView v-else-if="playing" :game="playing.game" :audio="playing.audio" @started="markPlayed(playing.game)" @leave="playing = null" />
    <div v-else class="flex h-full flex-col">
      <p v-if="!focused" class="border-b p-2 text-center text-sm text-muted-foreground">{{ t("clickForGamepad") }}</p>
      <p v-if="folderNeedsMouse && inputMode.mode.value === 'gamepad'" role="status" class="border-b p-2 text-center text-sm text-muted-foreground">
        {{ t("folderNeedsMouse") }}
      </p>
      <div v-if="saveProblems.length" class="mx-auto flex w-full max-w-3xl flex-col gap-2 px-4 pt-4"><ArcadeSaveProblem v-for="problem in saveProblems" :key="problem.game" :problem="problem" /></div>
      <ArcadeGameList
        v-model:query="query"
        :recent="plays.recent"
        class="min-h-0 flex-1"
        :state="library.state"
        :loading="library.isLoading"
        :error="error"
        :selected="selected"
        @choose="chooseFolder"
        @refresh="runAsync(() => library.refreshAsync())"
        @select="selected = $event"
        @play="play"
        @about="about = true"
        @controls="openControls"
      />
      <ArcadeAboutDialog v-model:open="about" />
      <ArcadeControlsDialog v-model:open="controls" :game="controlled" />
      <ArcadePadSetup />
    </div>
  </main>
</template>

<i18n lang="yaml">
de:
  needsComputer: Arcade braucht einen Computer mit Tastatur oder Gamepad. Auf dem Telefon läuft es nicht.
  clickForGamepad: Klicke einmal in das Fenster, damit das Gamepad erkannt wird.
  folderNeedsMouse: Für die Ordnerauswahl brauchst du Maus oder Tastatur.
en:
  needsComputer: Arcade needs a computer with a keyboard or gamepad. It does not run on a phone.
  clickForGamepad: Click into the window once, so the gamepad is read.
  folderNeedsMouse: Choosing the folder needs a mouse or keyboard.
</i18n>
