<script setup lang="ts">
import { CONTROLS, createPadSetup } from "~/lib/padSetup";

/** Sets up a gamepad without the standard layout, when it is pressed the first time (FR-016). */
const { t } = useI18n();
const settings = useSettingsStore();

const asked = shallowRef<string | null>(null);
const step = ref(0);
/** Gamepads the person did not want to set up now; asked again when the list is opened anew. */
const dismissed = new Set<string>();
let setup = createPadSetup();
let handle = 0;
/** Two gamepads of the same kind share their id. */
let index = 0;

const open = computed({
  get: () => asked.value !== null,
  set: (value) => !value && cancel(),
});

function cancel() {
  if (asked.value) dismissed.add(asked.value);
  asked.value = null;
}

function start(pad: Gamepad) {
  index = pad.index;
  setup = createPadSetup();
  step.value = 0;
  asked.value = pad.id;
}

function poll() {
  handle = requestAnimationFrame(poll);
  if (document.hidden || !document.hasFocus()) return;
  const pads = [...(navigator.getGamepads?.() ?? [])].filter((pad) => pad !== null && pad.mapping !== "standard");
  if (!asked.value) {
    // Null: read and not set up yet. The press that opens the questions answers none.
    const unknown = pads.find((pad) => settings.pads[pad!.id] === null && !dismissed.has(pad!.id) && pad!.buttons.some((button) => button.pressed));
    if (unknown) start(unknown);
    return;
  }
  const pad = pads.find((pad) => pad!.index === index && pad!.id === asked.value);
  // Pulled out: the next press starts over.
  if (!pad) return void (asked.value = null);
  const read = setup.read(pad, performance.now());
  step.value = read.step;
  if (read.step < CONTROLS.length) return;
  // Nothing answered would leave a gamepad that does nothing and is not asked again.
  if (!Object.keys(read.answers).length) return cancel();
  const id = asked.value;
  asked.value = null;
  settings.setPadAsync(id, read.answers).catch((error: unknown) => console.error("[haex-arcade] The gamepad set-up cannot be saved:", error));
}

onMounted(() => (handle = requestAnimationFrame(poll)));
onBeforeUnmount(() => cancelAnimationFrame(handle));
</script>

<template>
  <ShadcnDialog v-model:open="open">
    <ShadcnDialogContent :close-label="t('cancel')">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ t("title") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ t("skip") }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <p class="flex min-h-14 items-center justify-center text-center text-lg font-medium" aria-live="polite">{{ t("press", { control: t(`control${CONTROLS[step] ?? CONTROLS[0]}`) }) }}</p>
      <p class="text-center text-sm text-muted-foreground">{{ t("progress", { n: step + 1, total: CONTROLS.length }) }}</p>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<i18n lang="yaml">
de:
  title: Gamepad einrichten
  skip: Fehlt ein Knopf oder reagiert ein Trigger nicht, halte irgendeinen Knopf gedrückt, um ihn zu überspringen.
  press: "Drücke: {control}"
  progress: "{n} von {total}"
  cancel: Abbrechen
  control12: Oben
  control13: Unten
  control14: Links
  control15: Rechts
  control0: Untere Aktionstaste
  control1: Rechte Aktionstaste
  control2: Linke Aktionstaste
  control3: Obere Aktionstaste
  control4: Linke Schultertaste
  control5: Rechte Schultertaste
  control6: Linker Trigger
  control7: Rechter Trigger
  control8: Select
  control9: Start
  control10: Linken Stick drücken
  control11: Rechten Stick drücken
en:
  title: Set up gamepad
  skip: If a button is missing or a trigger does not react, hold any button to skip it.
  press: "Press: {control}"
  progress: "{n} of {total}"
  cancel: Cancel
  control12: Up
  control13: Down
  control14: Left
  control15: Right
  control0: Lower face button
  control1: Right face button
  control2: Left face button
  control3: Upper face button
  control4: Left shoulder button
  control5: Right shoulder button
  control6: Left trigger
  control7: Right trigger
  control8: Select
  control9: Start
  control10: Left stick pressed
  control11: Right stick pressed
</i18n>
