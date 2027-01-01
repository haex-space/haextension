<script setup lang="ts">
import { DIRECTIONS, type Device, type Layout } from "~/lib/layout";

/** The keys or gamepad controls of the layout in effect (FR-012, FR-014). */
const props = defineProps<{ layout: Layout; device: Device }>();
const { t } = useI18n();

const BUTTONS = ["button1", "button2", "button3", "button4", "button5", "button6"] as const;

const hints = computed(() => {
  const bindings = props.layout[props.device];
  return [
    { bindings: DIRECTIONS.map((direction) => bindings[direction]), label: t("move") },
    ...BUTTONS.map((button, index) => ({ bindings: [bindings[button]], label: t("button", { n: index + 1 }) })),
    { bindings: [bindings.coin], label: t("coin") },
    { bindings: [bindings.start], label: t("start") },
  ];
});
</script>

<template>
  <div class="flex flex-wrap justify-center gap-x-4 gap-y-2">
    <ArcadeBindingHint v-for="hint in hints" :key="hint.label" :bindings="hint.bindings" :label="hint.label" :device="device" />
    <UiKeyHint v-if="device === 'keys'" symbol="Esc" name="Escape" :label="t('menu')" />
  </div>
</template>

<i18n lang="yaml">
de:
  move: Bewegen
  button: "Knopf {n}"
  coin: Münze
  start: Start
  menu: Menü
en:
  move: Move
  button: "Button {n}"
  coin: Coin
  start: Start
  menu: Menu
</i18n>
