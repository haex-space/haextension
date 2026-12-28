<script setup lang="ts">
import { DIRECTIONS, type Layout } from "~/lib/layout";

/** The keys of the layout in effect (FR-012). */
const props = defineProps<{ layout: Layout }>();
const { t } = useI18n();

const BUTTONS = ["button1", "button2", "button3", "button4", "button5", "button6"] as const;

const hints = computed(() => {
  const { keys } = props.layout;
  return [
    { symbol: DIRECTIONS.map((direction) => keys[direction].label).join(""), name: t("directionKeys"), label: t("move") },
    ...BUTTONS.map((button, index) => ({ symbol: keys[button].label, name: undefined, label: t("button", { n: index + 1 }) })),
    { symbol: keys.coin.label, name: undefined, label: t("coin") },
    { symbol: keys.start.label, name: undefined, label: t("start") },
    { symbol: "Esc", name: "Escape", label: t("menu") },
  ];
});
</script>

<template>
  <div class="flex flex-wrap justify-center gap-x-4 gap-y-2">
    <UiKeyHint v-for="hint in hints" :key="hint.label" :symbol="hint.symbol" :name="hint.name" :label="hint.label" />
  </div>
</template>

<i18n lang="yaml">
de:
  directionKeys: Pfeiltasten
  move: Bewegen
  button: "Knopf {n}"
  coin: Münze
  start: Start
  menu: Menü
en:
  directionKeys: Arrow keys
  move: Move
  button: "Button {n}"
  coin: Coin
  start: Start
  menu: Menu
</i18n>
