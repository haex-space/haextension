<script setup lang="ts">
import { useElementSize } from "@vueuse/core";
import { LogOut, Menu } from "@lucide/vue";
import { resumeIfSuspended } from "#haex-ui/lib/audioUnlock";
import { controllerScheme } from "#haex-ui/lib/controller/scheme";
import { hasModifier } from "~/lib/input";
import { padIdOf } from "~/composables/useGamepads";
import { bindingSymbol, withSelect } from "~/lib/hints";
import { actionsOfKey, layoutInEffect } from "~/lib/layout";
import type { Game, GameFiles } from "~/lib/library";
import { fitPicture } from "~/lib/screen";
import { AUTO_SLOT, mayLoad, OtherVersionError, SLOTS, StateTooLargeError, stepSlot, type Slot } from "~/lib/states";

/** One game from loading to leaving it (FR-010 to FR-012, FR-015, FR-017, FR-019, FR-020). */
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
const states = useStatesStore();
const layout = computed(() => layoutInEffect(settings.layout, settings.gameLayouts[props.game.name]));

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
/** The slot of the combinations. */
const slot = ref<Slot>(SLOTS[0]);
const automatic = computed(() => states.saved.find((state) => state.slot === AUTO_SLOT));
/** Continuing failed; the question is asked again. */
const continueFailed = ref(false);
const reading = ref(false);
/** What a save or load did, shown for a short time. */
const message = ref<string | null>(null);
let messageTimer: ReturnType<typeof setTimeout> | undefined;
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
    await settings.loadGameLayoutAsync(props.game.name);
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

function say(text: string) {
  message.value = text;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => (message.value = null), 4000);
}

async function saveTo(target: Slot) {
  slot.value = target;
  const saving = engine.takeState(target);
  if (!saving) return say(t(engine.hasStates.value === false ? "noStates" : "notYet"));
  try {
    await saving;
    say(t("saved", { n: target }));
  } catch (error) {
    console.error("[haex-arcade] The state cannot be saved:", error);
    say(t(error instanceof StateTooLargeError ? "tooLarge" : "saveFailed"));
  }
}

/** The load that has not reached the game yet; there is one at a time. */
let pendingLoad: symbol | null = null;

/** Who opens the menu or plays on meanwhile must not lose that game. */
function stopLoad(tell: boolean) {
  if (pendingLoad && tell) say(t("loadStopped"));
  pendingLoad = null;
}

async function loadFrom(target: Slot) {
  if (pendingLoad) return;
  slot.value = target;
  const load = (pendingLoad = Symbol());
  const isWanted = () => pendingLoad === load;
  let handed = false;
  try {
    // A state saved just now is still being written.
    await engine.writeAsync(async () => {});
    if (!isWanted()) return;
    const state = states.saved.find((saved) => saved.slot === target);
    if (!state) return say(t("emptySlot", { n: target }));
    if (!mayLoad(state)) return say(t("otherVersion"));
    const packed = await states.readAsync(props.game.name, target);
    if (!isWanted()) return;
    const restored = await engine.restoreAsync(packed, () => {
      handed = isWanted();
      if (!handed) return false;
      pendingLoad = null;
      if (menu.value) resume();
      return true;
    });
    if (handed || isWanted()) say(t(restored ? "loadedSlot" : "loadFailed", { n: target }));
  } catch (error) {
    console.error("[haex-arcade] The state cannot be loaded:", error);
    if (isWanted()) say(t(error instanceof OtherVersionError ? "otherVersion" : "loadFailed"));
  } finally {
    if (isWanted()) pendingLoad = null;
  }
}

function remove(target: Slot) {
  engine.writeAsync(() => states.removeAsync(props.game.name, target)).catch((error: unknown) => {
    console.error("[haex-arcade] The state cannot be deleted:", error);
    say(t("removeFailed"));
  });
}

function changeSlot(by: 1 | -1) {
  slot.value = stepSlot(slot.value, by);
  say(t(states.saved.some((state) => state.slot === slot.value) ? "usedSlot" : "emptySlot", { n: slot.value }));
}

async function continueGame() {
  // Inside the person's action, or the sound may not start.
  unlockSound();
  reading.value = true;
  try {
    const packed = await states.readAsync(props.game.name, AUTO_SLOT);
    if (gone) return;
    continueFailed.value = false;
    engine.continueAsync(packed);
    play();
  } catch (error) {
    console.error("[haex-arcade] The automatic state cannot be read:", error);
    continueFailed.value = true;
  } finally {
    reading.value = false;
  }
}

// The game was dropped; it is loaded again for the next try.
watch(engine.continueFailed, (failedNow) => {
  if (!failedNow) return;
  continueFailed.value = true;
  started.value = menu.value = loaded.value = false;
  loadAsync();
});

/** Whether the gamepads and arrow keys belong to the game. */
const playingNow = () => started.value && !showProblem.value && !menu.value;
useMenus(() => !playingNow());
const { mode, gamepadUsed } = useInputMode();

/** What is pressed during the emulator's start-up notice does not reach the person's game. */
function watchCoin() {
  if (!engine.canSave.value) return engine.input.forgetCoin();
  if (!engine.input.askedForCoin()) return;
  const coin = layout.value[mode.value === "gamepad" ? "pad1" : "keys"].coin;
  if (coin) say(t("coinFirst", { control: bindingSymbol(coin, padIdOf(0)) }));
}

const gamepads = useGamepads((pads, pressed) => {
  if (!playingNow()) return;
  if (pressed) gamepadUsed();
  watchCoin();
  const commands = engine.readPads(pads, layout.value);
  if (commands.includes("end")) emit("leave");
  else if (commands.includes("menu")) openMenu();
  else if (commands.includes("save")) saveTo(slot.value);
  else if (commands.includes("load")) loadFrom(slot.value);
  else if (commands.includes("slotPrevious")) changeSlot(-1);
  else if (commands.includes("slotNext")) changeSlot(1);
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
  stopLoad(true);
  engine.pause();
  menu.value = true;
  gamepads.suspend();
}

function resume() {
  stopLoad(true);
  menu.value = false;
  unlockSound();
  gamepads.suspend();
  engine.resume();
}

function restart() {
  stopLoad(false);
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
  const actions = actionsOfKey(layout.value, event.code);
  if (!actions.length) return;
  event.preventDefault();
  for (const action of actions) engine.input.press(0, action, event.code);
}

function onKeyup(event: KeyboardEvent) {
  for (const action of actionsOfKey(layout.value, event.code)) engine.input.release(0, action, event.code);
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
  stopLoad(false);
  clearTimeout(messageTimer);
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
        <div class="flex w-full max-w-lg flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground" :aria-busy="!ready">
          <h2 class="text-lg font-semibold">{{ game.title }}</h2>
          <ArcadeKeyHints :layout="layout" :device="mode === 'gamepad' ? 'pad1' : 'keys'" />
          <ArcadeHintBar v-if="mode === 'gamepad'" context="menu" back />
          <ArcadeContinueDialog
            v-if="ready && automatic"
            :state="automatic"
            :shape="engine.shape.value"
            :failed="continueFailed"
            :busy="reading"
            @back="emit('leave')"
            @anew="play"
            @resume="continueGame"
          />
          <div v-else class="flex justify-end gap-2">
            <ShadcnButton variant="secondary" @click="emit('leave')">{{ t("back") }}</ShadcnButton>
            <ShadcnButton v-if="ready" :ref="(button: any) => button?.$el.focus()" @click="play">{{ t("play") }}</ShadcnButton>
            <ShadcnButton v-else disabled>{{ t("loading") }}</ShadcnButton>
          </div>
        </div>
      </div>

      <p v-else-if="pausedByPage" class="absolute inset-x-0 top-4 text-center text-sm text-white">{{ t("pausedByPage") }}</p>
      <p v-else-if="engine.waiting.value" class="absolute inset-x-0 top-4 text-center text-sm text-white">{{ t("waiting") }}</p>
      <p v-else-if="message" role="status" class="absolute inset-x-0 top-4 text-center"><span class="rounded-md bg-black/75 px-3 py-2 text-base font-medium text-white">{{ message }}</span></p>
      <p v-if="audioBlocked" class="absolute inset-x-0 bottom-4 text-center text-sm text-white">{{ t("soundBlocked") }}</p>
    </div>

    <div v-if="started && !showProblem" class="flex items-center gap-3 border-t bg-background p-2">
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <ArcadeKeyHints :layout="layout" :device="mode === 'gamepad' ? 'pad1' : 'keys'" />
        <ArcadeHintBar v-if="mode === 'gamepad' && engine.hasStates.value" context="game" :slot-number="slot" />
      </div>
      <div class="flex shrink-0 flex-col items-stretch gap-1">
        <ShadcnButton variant="ghost" class="justify-start" @click="openMenu">
          <Menu />
          {{ t("menu") }}
          <UiKeyHint v-if="mode === 'gamepad'" :symbol="withSelect(controllerScheme.menu, padIdOf(0))" label="" />
        </ShadcnButton>
        <ShadcnButton variant="ghost" class="justify-start" @click="emit('leave')">
          <LogOut />
          {{ t("end") }}
          <UiKeyHint v-if="mode === 'gamepad'" :symbol="withSelect(9, padIdOf(0))" label="" />
        </ShadcnButton>
      </div>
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
      :save-problems="engine.saveProblems.value"
      :message="message"
      @resume="resume"
      @restart="restart"
      @end="emit('leave')"
      @sound="changeSound"
      @fullscreen="fullscreen.toggle()"
    >
      <template #states>
        <ArcadeStateSlots
          :states="states.saved"
          :has-states="engine.hasStates.value"
          :can-save="engine.canSave.value"
          :selected="slot"
          :shape="engine.shape.value"
          :message="message"
          @save="saveTo"
          @load="loadFrom"
          @remove="remove"
        />
      </template>
      <template #controls>
        <ArcadeControlsPage :game="game" :names="engine.controls.value" />
      </template>
    </ArcadePauseMenu>
  </div>
</template>

<i18n lang="yaml">
de:
  back: Zurück zur Liste
  play: Spielen
  loading: Wird geladen …
  menu: Menü
  end: Spiel beenden
  coinFirst: "Startet nichts? Erst eine Münze einwerfen: {control}"
  pausedByPage: Pause. Klicke ins Spiel, damit es weitergeht.
  soundBlocked: Drücke eine Taste, um den Ton einzuschalten
  waiting: Nach dem Starthinweis des Emulators geht es weiter
  saved: "Auf Platz {n} gespeichert"
  saveFailed: Der Spielstand ließ sich nicht speichern.
  tooLarge: Der Spielstand dieses Spiels ist zu groß zum Speichern.
  noStates: Der Emulator kann für dieses Spiel keine Spielstände speichern.
  notYet: Speichern geht erst etwa acht Sekunden nach dem Start.
  loadedSlot: "Platz {n} geladen"
  loadFailed: Der Spielstand ließ sich nicht laden.
  loadStopped: Laden abgebrochen. Das laufende Spiel bleibt, wie es ist.
  otherVersion: Der Spielstand stammt von einer anderen Version des Emulators.
  removeFailed: Der Spielstand ließ sich nicht löschen.
  usedSlot: "Platz {n}"
  emptySlot: "Platz {n} (leer)"
en:
  back: Back to the list
  play: Play
  loading: Loading …
  menu: Menu
  end: End game
  coinFirst: "Nothing starts? Insert a coin first: {control}"
  pausedByPage: Paused. Click into the game to go on.
  soundBlocked: Press a key to switch on the sound
  waiting: The game goes on after the start-up notice of the emulator
  saved: "Saved to slot {n}"
  saveFailed: The state could not be saved.
  tooLarge: The state of this game is too large to be saved.
  noStates: The emulator cannot save states for this game.
  notYet: Saving works about eight seconds after the start.
  loadedSlot: "Slot {n} loaded"
  loadFailed: The state could not be loaded.
  loadStopped: Loading was stopped. The running game stays as it is.
  otherVersion: The state is from another version of the emulator.
  removeFailed: The state could not be deleted.
  usedSlot: "Slot {n}"
  emptySlot: "Slot {n} (empty)"
</i18n>
