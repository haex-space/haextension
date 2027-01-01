<script setup lang="ts">
import {
  ACTIONS, assign, DEFAULT_LAYOUT, DEVICES, layoutInEffect, sameBinding, usedBy,
  type Action, type Binding, type controlNames, type Device, type LayoutChanges,
} from "~/lib/layout";
import type { Game } from "~/lib/library";

/** Which key or gamepad control does what, for all games or for one (FR-024 to FR-026). */
const props = defineProps<{
  /** The game that can have controls of its own; its changes are already read. */
  game?: Game;
  /** The game's own names, while it is loaded. */
  names?: ReturnType<typeof controlNames>;
}>();

const { t } = useI18n();
const settings = useSettingsStore();
const { mode } = useInputMode();

/** Only what differs from the general layout; what the game has of its own is what acts in it. */
const own = computed<LayoutChanges>(() => (props.game && settings.gameLayouts[props.game.name]) || {});
const level = ref<"all" | "game">(Object.keys(own.value).length ? "game" : "all");
const device = ref<Device>(mode.value === "gamepad" ? "pad1" : "keys");
/** The action that waits for its key. */
const asked = ref<Action | null>(null);
const refused = ref(false);
const unsaved = ref(false);

const general = computed(() => layoutInEffect(settings.layout));
const below = computed(() => (level.value === "game" ? general.value : DEFAULT_LAYOUT));
const changes = computed<LayoutChanges>(() => (level.value === "game" ? own.value : settings.layout));
const layout = computed(() => layoutInEffect(below.value, changes.value));
/** What acts in the game, on both levels. */
const inGame = computed(() => layoutInEffect(general.value, own.value));
const isChanged = computed(() => Object.keys(changes.value).length > 0);

const rows = computed(() =>
  ACTIONS.map((action) => {
    const binding = layout.value[device.value][action];
    const all = level.value === "all";
    const twice = usedBy(layout.value, device.value, binding, action).length > 0;
    return {
      action,
      binding,
      name: props.names?.[device.value === "pad2" ? 1 : 0][action],
      changed: changes.value[device.value]?.[action] !== undefined,
      twice,
      // What the general layout cannot show: the game has another key here, or this one twice.
      otherInGame: all && !sameBinding(inGame.value[device.value][action], binding),
      twiceInGame: all && !twice && usedBy(inGame.value, device.value, inGame.value[device.value][action], action).length > 0,
    };
  }),
);

type Question = { kind: "reset" } | { kind: "replace"; device: Device; action: Action; binding: Binding; others: Action[] };
const question = shallowRef<Question | null>(null);
/** Kept while the dialog closes, so its text does not change on the way out. */
const shown = shallowRef<Question | null>(null);
const asking = computed({ get: () => question.value !== null, set: (value) => !value && (question.value = null) });
function ask(next: Question) {
  // The answer to the question must not be taken as the key that was waited for.
  capture.stop();
  shown.value = question.value = next;
}

async function saveAsync(next: LayoutChanges) {
  unsaved.value = false;
  try {
    await settings.setLayoutAsync(next, level.value === "game" ? props.game!.name : undefined);
  } catch (error) {
    console.error("[haex-arcade] The controls cannot be saved:", error);
    unsaved.value = true;
  }
}

const change = (on: Device, action: Action, binding: Binding) => saveAsync(assign(below.value, changes.value, on, action, binding));

const capture = useControlCapture(
  (binding) => {
    const action = asked.value!;
    const others = usedBy(layout.value, device.value, binding, action);
    if (others.length) ask({ kind: "replace", device: device.value, action, binding, others });
    else change(device.value, action, binding);
  },
  () => (refused.value = true),
);

function choose(action: Action) {
  asked.value = action;
  refused.value = false;
  capture.start(device.value);
}

function confirm() {
  const answered = shown.value!;
  if (answered.kind === "reset") saveAsync({});
  else change(answered.device, answered.action, answered.binding);
}

watch([level, device], () => {
  capture.stop();
  refused.value = false;
});
</script>

<template>
  <div class="flex flex-col gap-3">
    <ShadcnTabs v-if="game" v-model="level">
      <ShadcnTabsList class="w-full" :aria-label="t('level')">
        <ShadcnTabsTrigger value="all">{{ t("all") }}</ShadcnTabsTrigger>
        <ShadcnTabsTrigger value="game">{{ t("game") }}</ShadcnTabsTrigger>
      </ShadcnTabsList>
    </ShadcnTabs>
    <p v-if="game" class="text-sm text-muted-foreground">{{ t(level === "game" ? "gameOnly" : "allGames", { game: game.title }) }}</p>

    <ShadcnTabs v-model="device">
      <ShadcnTabsList class="w-full" :aria-label="t('device')">
        <ShadcnTabsTrigger v-for="one in DEVICES" :key="one" :value="one">{{ t(one) }}</ShadcnTabsTrigger>
      </ShadcnTabsList>
    </ShadcnTabs>

    <ul class="grid gap-1 sm:grid-cols-2">
      <li v-for="row in rows" :key="row.action">
        <ShadcnButton variant="ghost" class="h-auto min-h-9 w-full justify-between gap-2 px-2 whitespace-normal" @click="choose(row.action)">
          <span class="flex min-w-0 flex-col items-start text-left">
            <span>{{ t(row.action) }}</span>
            <span v-if="row.name" class="text-xs font-normal text-muted-foreground">{{ row.name }}</span>
            <span v-if="row.changed" class="text-xs font-normal text-muted-foreground">{{ t("changed") }}</span>
            <span v-if="row.otherInGame" class="text-xs font-normal text-muted-foreground">{{ t("otherInGame", { game: game!.title }) }}</span>
            <span v-if="row.twice" class="text-xs font-normal text-warning">{{ t("twice") }}</span>
            <span v-if="row.twiceInGame" class="text-xs font-normal text-warning">{{ t("twiceInGame", { game: game!.title }) }}</span>
          </span>
          <span v-if="capture.capturing.value && asked === row.action" class="text-xs text-primary">{{ t(device === "keys" ? "pressKey" : "pressControl") }}</span>
          <ArcadeBindingHint v-else-if="row.binding" :bindings="[row.binding]" label="" :device="device" />
          <span v-else class="text-xs font-normal text-muted-foreground">{{ t("none") }}</span>
        </ShadcnButton>
      </li>
    </ul>

    <p role="status" class="min-h-10 text-sm">
      <template v-if="capture.capturing.value">{{ t(mode !== "gamepad" ? "waiting" : device === "keys" ? "waitingForKey" : "waitingForPad") }}</template>
      <template v-else-if="refused">{{ t(device === "keys" ? "refusedKey" : "refusedControl") }}</template>
    </p>
    <p :class="{ invisible: device === 'keys' }" class="text-xs text-muted-foreground">{{ t("padNote") }}</p>
    <ShadcnAlert v-if="unsaved" variant="warning" :title="t('unsaved')">{{ t("unsavedHint") }}</ShadcnAlert>

    <ShadcnButton variant="outline" class="self-start" :disabled="!isChanged" @click="ask({ kind: 'reset' })">
      {{ t(level === "game" ? "resetGame" : "resetAll") }}
    </ShadcnButton>

    <ShadcnAlertDialog v-model:open="asking">
      <ShadcnAlertDialogContent>
        <ShadcnAlertDialogHeader>
          <template v-if="shown?.kind === 'replace'">
            <ShadcnAlertDialogTitle>{{ t("usedTitle") }}</ShadcnAlertDialogTitle>
            <ShadcnAlertDialogDescription>
              {{ t("used", { others: shown.others.map((action) => t(action)).join(", "), action: t(shown.action) }) }}
            </ShadcnAlertDialogDescription>
          </template>
          <template v-else>
            <ShadcnAlertDialogTitle>{{ t(level === "game" ? "resetGameQuestion" : "resetAllQuestion") }}</ShadcnAlertDialogTitle>
            <ShadcnAlertDialogDescription>{{ t(level === "game" ? "resetGameText" : "resetAllText") }}</ShadcnAlertDialogDescription>
          </template>
        </ShadcnAlertDialogHeader>
        <ShadcnAlertDialogFooter>
          <ShadcnAlertDialogCancel>{{ t("cancel") }}</ShadcnAlertDialogCancel>
          <ShadcnAlertDialogAction @click="confirm">{{ t(shown?.kind === "replace" ? "replace" : "reset") }}</ShadcnAlertDialogAction>
        </ShadcnAlertDialogFooter>
        <ArcadeHintBar context="menu" back />
      </ShadcnAlertDialogContent>
    </ShadcnAlertDialog>
  </div>
</template>

<i18n lang="yaml">
de:
  level: Geltungsbereich
  all: Alle Spiele
  game: Nur dieses Spiel
  gameOnly: "Änderungen gelten nur für {game}. Alles andere folgt der Belegung für alle Spiele."
  allGames: Änderungen gelten für alle Spiele, außer wo ein Spiel eine eigene Belegung hat.
  device: Gerät
  keys: Tastatur
  pad1: Gamepad 1
  pad2: Gamepad 2
  up: Hoch
  down: Runter
  left: Links
  right: Rechts
  button1: Knopf 1
  button2: Knopf 2
  button3: Knopf 3
  button4: Knopf 4
  button5: Knopf 5
  button6: Knopf 6
  coin: Münze
  start: Start
  changed: geändert
  none: nicht belegt
  twice: doppelt belegt
  otherInGame: "in {game} anders belegt"
  twiceInGame: "in {game} doppelt belegt"
  pressKey: Taste drücken …
  pressControl: Knopf drücken …
  waiting: Escape bricht ab. Ohne Eingabe endet das Warten nach acht Sekunden.
  waitingForKey: Hier fehlt eine Taste der Tastatur. Ein Knopf am Gamepad bricht ab.
  waitingForPad: Jeder Knopf wird belegt, auch der für Zurück. Zum Abbrechen acht Sekunden nichts drücken.
  refusedKey: Diese Taste kann nicht belegt werden, weil haex-vault oder das Menü sie braucht.
  refusedControl: Der linke Stick bewegt immer und kann nichts anderes tun.
  padNote: Der linke Stick bewegt immer. Was auf Select liegt, wirkt erst beim Loslassen und nur kurz. Die Kombinationen mit Select bleiben, wie sie sind.
  unsaved: Die Belegung ließ sich nicht speichern
  unsavedHint: Sie gilt, bis die Erweiterung geschlossen wird.
  resetAll: Belegung für alle Spiele zurücksetzen
  resetGame: Belegung dieses Spiels zurücksetzen
  resetAllQuestion: Belegung für alle Spiele zurücksetzen?
  resetGameQuestion: Belegung dieses Spiels zurücksetzen?
  resetAllText: Tastatur und beide Gamepads bekommen die Standardbelegung. Änderungen für einzelne Spiele bleiben.
  resetGameText: Das Spiel folgt danach auf Tastatur und Gamepads wieder der Belegung für alle Spiele.
  reset: Zurücksetzen
  usedTitle: Schon belegt
  used: "Bisher: {others}. Beim Ersetzen verliert diese Aktion ihre Belegung, und es gilt: {action}."
  replace: Ersetzen
  cancel: Abbrechen
en:
  level: Applies to
  all: All games
  game: This game only
  gameOnly: "Changes apply to {game} only. Everything else follows the controls for all games."
  allGames: Changes apply to all games, except where a game has controls of its own.
  device: Device
  keys: Keyboard
  pad1: Gamepad 1
  pad2: Gamepad 2
  up: Up
  down: Down
  left: Left
  right: Right
  button1: Button 1
  button2: Button 2
  button3: Button 3
  button4: Button 4
  button5: Button 5
  button6: Button 6
  coin: Coin
  start: Start
  changed: changed
  none: not assigned
  twice: assigned twice
  otherInGame: "different in {game}"
  twiceInGame: "assigned twice in {game}"
  pressKey: Press a key …
  pressControl: Press a button …
  waiting: Escape cancels. Without a press the wait ends after eight seconds.
  waitingForKey: A key of the keyboard is needed here. A gamepad button cancels.
  waitingForPad: Any button is assigned, also the one for Back. To cancel, press nothing for eight seconds.
  refusedKey: This key cannot be assigned, because haex-vault or the menu needs it.
  refusedControl: The left stick always moves and can do nothing else.
  padNote: The left stick always moves. What is on Select acts when it is released, and only briefly. The combinations with Select stay as they are.
  unsaved: The controls could not be saved
  unsavedHint: They apply until the extension is closed.
  resetAll: Reset the controls for all games
  resetGame: Reset the controls of this game
  resetAllQuestion: Reset the controls for all games?
  resetGameQuestion: Reset the controls of this game?
  resetAllText: The keyboard and both gamepads get the default controls. Changes for single games stay.
  resetGameText: The game then follows the controls for all games again, on the keyboard and the gamepads.
  reset: Reset
  usedTitle: Already in use
  used: "So far: {others}. If you replace it, that action loses its assignment, and it does this: {action}."
  replace: Replace
  cancel: Cancel
</i18n>
