<script setup lang="ts">
import { useElementSize } from "@vueuse/core";
import { Menu } from "@lucide/vue";
import { resumeIfSuspended } from "#haex-ui/lib/audioUnlock";
import { hasModifier } from "~/lib/input";
import { actionOfKey, DEFAULT_LAYOUT } from "~/lib/layout";
import type { Game, GameFiles } from "~/lib/library";
import { fitPicture } from "~/lib/screen";

/** One game from loading to leaving it (FR-010 to FR-012, FR-017). */
const props = defineProps<{
  game: Game;
  /** Unlocked by the action that started the game. */
  audio: AudioContext;
}>();
const emit = defineEmits<{ leave: []; started: [] }>();

const { t } = useI18n();
const engine = useEngine();
const library = useLibraryStore();
const settings = useSettingsStore();
const layout = DEFAULT_LAYOUT;

const canvas = ref<HTMLCanvasElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const { width, height } = useElementSize(stage);
const picture = computed(() => (engine.shape.value ? fitPicture({ width: width.value, height: height.value }, engine.shape.value) : null));

// The layer's dialogs lie outside the game's element, so the whole page is taken.
const fullscreen = useFullscreen(ref(typeof document === "undefined" ? null : document.documentElement));

const files = shallowRef<GameFiles | null>(null);
const loaded = ref(false);
const started = ref(false);
const menu = ref(false);
const failure = ref<string | null>(null);
/** The person chose to start in spite of the problem. */
const accepted = ref(false);
const audioBlocked = ref(false);
let gone = false;

const problem = computed(() => {
  if (failure.value) return { kind: "unknown" as const, text: failure.value };
  return loaded.value ? engine.problem.value : null;
});
const failed = computed(() => failure.value !== null || (loaded.value && engine.state.value === "failed"));
const showProblem = computed(() => failed.value || (problem.value !== null && !accepted.value));
const ready = computed(() => loaded.value && !started.value && !showProblem.value);
const pausedByPage = computed(() => started.value && !menu.value && engine.state.value === "paused");

async function loadAsync() {
  try {
    await settings.loadAsync();
    const found = await library.filesAsync(props.game);
    if (gone) return;
    files.value = found;
    await engine.loadAsync(props.game.name, found, canvas.value!, props.audio, settings.sound);
    loaded.value = true;
  } catch (error) {
    console.error("[haex-arcade] The game did not start:", error);
    failure.value = error instanceof Error ? error.message : String(error);
  }
}

/** Sound that was refused starts with the next action of the person. */
function unlockSound() {
  resumeIfSuspended(props.audio);
  audioBlocked.value = false;
}

/** Whether the gamepads and arrow keys belong to the game. */
const playingNow = () => started.value && !showProblem.value && !menu.value;
const navigate = useGamepadNavigation({ active: () => !playingNow() });
const { mode } = useInputMode();

const gamepads = useGamepads((pads) => {
  // Read in every case, so a button held while the game is left is not pressed anew in the menu.
  const wasPlaying = playingNow();
  navigate(pads);
  // The reading that chose Play or Resume belongs to the menu, not to the game.
  if (!wasPlaying || !playingNow()) return;
  const commands = engine.readPads(pads, layout);
  if (commands.includes("end")) emit("leave");
  else if (commands.includes("menu")) openMenu();
});

function play() {
  unlockSound();
  gamepads.suspend();
  started.value = true;
  emit("started");
  engine.resume();
  // A context that does not start now waits for a key press.
  setTimeout(() => (audioBlocked.value = !gone && props.audio.state === "suspended"), 500);
}

function openMenu() {
  if (engine.state.value !== "running" && engine.state.value !== "paused") return;
  engine.pause();
  menu.value = true;
  gamepads.suspend();
}

function resume() {
  menu.value = false;
  unlockSound();
  gamepads.suspend();
  engine.resume();
}

function restart() {
  engine.restart();
  resume();
}

function changeSound(value: typeof settings.sound) {
  engine.setSound(value);
  settings.setSoundAsync(value).catch((error: unknown) => {
    engine.setSound(settings.sound);
    console.error("[haex-arcade] The volume cannot be saved:", error);
  });
}

// In the capture phase, so an open menu is seen before its dialog handles Escape.
function onKeydown(event: KeyboardEvent) {
  if (menu.value) return;
  if (event.code === "Escape") {
    event.preventDefault();
    if (!started.value || showProblem.value) emit("leave");
    else openMenu();
    return;
  }
  if (!started.value || showProblem.value) return;
  if (audioBlocked.value) unlockSound();
  if (engine.state.value !== "running" || hasModifier(event)) return;
  const action = actionOfKey(layout, event.code);
  if (!action) return;
  event.preventDefault();
  engine.input.press(0, action, event.code);
}

function onKeyup(event: KeyboardEvent) {
  const action = actionOfKey(layout, event.code);
  if (action) engine.input.release(0, action, event.code);
}

/** A context that starts late takes the hint away again. */
function onAudioState() {
  if (props.audio.state === "running") audioBlocked.value = false;
}

onMounted(() => {
  props.audio.addEventListener("statechange", onAudioState);
  window.addEventListener("keydown", onKeydown, true);
  window.addEventListener("keyup", onKeyup, true);
  loadAsync();
});

onBeforeUnmount(() => {
  gone = true;
  props.audio.removeEventListener("statechange", onAudioState);
  window.removeEventListener("keydown", onKeydown, true);
  window.removeEventListener("keyup", onKeyup, true);
  engine.end();
  props.audio.close().catch(() => {});
});
</script>

<template>
  <div class="flex h-full flex-col">
    <div ref="stage" class="relative min-h-0 flex-1 overflow-hidden bg-black">
      <canvas
        ref="canvas"
        class="absolute top-1/2 left-1/2 [image-rendering:pixelated]"
        :style="picture ? { width: `${picture.width}px`, height: `${picture.height}px`, transform: `translate(-50%, -50%) rotate(${picture.turn}deg)` } : { display: 'none' }"
        :aria-label="game.title"
      />

      <div v-if="showProblem" class="absolute inset-0 flex items-center justify-center p-4">
        <ArcadeStartProblem
          :title="game.title"
          :problem="problem"
          :missing-files="files?.missing ?? []"
          :stopped="started && failed"
          :can-start="!failed"
          @anyway="accepted = true"
          @back="emit('leave')"
        />
      </div>

      <div v-else-if="!started" class="absolute inset-0 flex items-center justify-center overflow-auto p-4">
        <div class="flex w-full max-w-lg flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground">
          <h2 class="text-lg font-semibold">{{ game.title }}</h2>
          <ArcadeHintBar v-if="mode === 'gamepad'" context="menu" back />
          <ArcadeKeyHints v-else :layout="layout" />
          <div class="flex justify-end gap-2">
            <ShadcnButton variant="secondary" @click="emit('leave')">{{ t("back") }}</ShadcnButton>
            <ShadcnButton v-if="ready" :ref="(button: any) => button?.$el.focus()" @click="play">{{ t("play") }}</ShadcnButton>
            <ShadcnButton v-else disabled>{{ t("loading") }}</ShadcnButton>
          </div>
        </div>
      </div>

      <p v-else-if="pausedByPage" class="absolute inset-x-0 top-4 text-center text-sm text-white">{{ t("pausedByPage") }}</p>
      <p v-if="audioBlocked" class="absolute inset-x-0 bottom-4 text-center text-sm text-white">{{ t("soundBlocked") }}</p>
    </div>

    <div v-if="started && !showProblem" class="flex items-center gap-3 border-t bg-background p-2">
      <ArcadeHintBar v-if="mode === 'gamepad'" context="game" class="min-w-0 flex-1" />
      <ArcadeKeyHints v-else :layout="layout" class="min-w-0 flex-1" />
      <ShadcnButton variant="ghost" @click="openMenu">
        <Menu />
        {{ t("menu") }}
      </ShadcnButton>
    </div>

    <ArcadePauseMenu
      :open="menu && !failed"
      :title="game.title"
      :sound="settings.sound"
      :layout="layout"
      :fps="engine.fps.value"
      :can-fullscreen="fullscreen.available.value"
      :fullscreen="fullscreen.active.value"
      :missing-samples="files?.missingSamples ?? []"
      @resume="resume"
      @restart="restart"
      @end="emit('leave')"
      @sound="changeSound"
      @fullscreen="fullscreen.toggle()"
    />
  </div>
</template>

<i18n lang="yaml">
de:
  back: Zurück zur Liste
  play: Spielen
  loading: Wird geladen …
  menu: Menü
  pausedByPage: Pause, solange das Fenster nicht im Vordergrund ist
  soundBlocked: Drücke eine Taste, um den Ton einzuschalten
en:
  back: Back to the list
  play: Play
  loading: Loading …
  menu: Menu
  pausedByPage: Paused while the window is not in front
  soundBlocked: Press a key to switch on the sound
</i18n>
