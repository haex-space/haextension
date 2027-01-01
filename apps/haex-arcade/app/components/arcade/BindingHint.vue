<script setup lang="ts">
import { buttonName, connectedPadId } from "#haex-ui/lib/controller/names";
import type { Binding } from "~/lib/layout";
import { controlId } from "~/lib/pad";

/** The symbols of keys or gamepad controls with what they do; nothing for those not assigned. */
const props = defineProps<{ bindings: (Binding | null)[]; label: string }>();
const { t, te } = useI18n();

const SYMBOLS: Record<string, string> = {
  b12: "✚ ↑", b13: "✚ ↓", b14: "✚ ←", b15: "✚ →",
  "a2-": "R ←", "a2+": "R →", "a3-": "R ↑", "a3+": "R ↓",
};
const DIRECTION_PAD = "b12 b13 b14 b15";

/** A button is called what the menus call it: what is printed on it. */
const symbolOf = (id: string) => SYMBOLS[id] ?? (id.startsWith("b") ? buttonName(Number(id.slice(1)), connectedPadId()) : id);

const shown = computed(() => {
  const given = props.bindings.filter((binding) => binding !== null);
  if (!given.length) return null;
  const ids = given.map((binding) => ("code" in binding ? binding.code : controlId(binding)));
  if (ids.join(" ") === DIRECTION_PAD) return { symbol: "✚", name: t("pad") };
  const symbols = given.map((binding, index) => ("code" in binding ? binding.label : symbolOf(ids[index]!)));
  const nameOf = (id: string, index: number) => (te(id) ? t(id) : symbols[index]!);
  const symbol = symbols.join(symbols.every((one) => one.length === 1) ? "" : " ");
  const name = ids.map(nameOf).join(", ");
  return { symbol, name: name === symbol ? undefined : name };
});
</script>

<template>
  <UiKeyHint v-if="shown" :symbol="shown.symbol" :name="shown.name" :label="label" />
</template>

<i18n lang="yaml">
de:
  pad: Steuerkreuz
  ArrowUp: Pfeil hoch
  ArrowDown: Pfeil runter
  ArrowLeft: Pfeil links
  ArrowRight: Pfeil rechts
  Space: Leertaste
  Enter: Eingabetaste
  Backspace: Rücktaste
  ShiftLeft: Linke Umschalttaste
  ShiftRight: Rechte Umschalttaste
  b0: Untere Aktionstaste
  b1: Rechte Aktionstaste
  b2: Linke Aktionstaste
  b3: Obere Aktionstaste
  b4: Linke Schultertaste
  b5: Rechte Schultertaste
  b6: Linker Trigger
  b7: Rechter Trigger
  b10: Linken Stick drücken
  b11: Rechten Stick drücken
  b12: Steuerkreuz hoch
  b13: Steuerkreuz runter
  b14: Steuerkreuz links
  b15: Steuerkreuz rechts
  a2-: Rechter Stick links
  a2+: Rechter Stick rechts
  a3-: Rechter Stick hoch
  a3+: Rechter Stick runter
en:
  pad: Direction pad
  ArrowUp: Up arrow
  ArrowDown: Down arrow
  ArrowLeft: Left arrow
  ArrowRight: Right arrow
  Space: Space bar
  Enter: Enter
  Backspace: Backspace
  ShiftLeft: Left Shift
  ShiftRight: Right Shift
  b0: Lower face button
  b1: Right face button
  b2: Left face button
  b3: Upper face button
  b4: Left shoulder button
  b5: Right shoulder button
  b6: Left trigger
  b7: Right trigger
  b10: Press the left stick
  b11: Press the right stick
  b12: Direction pad up
  b13: Direction pad down
  b14: Direction pad left
  b15: Direction pad right
  a2-: Right stick left
  a2+: Right stick right
  a3-: Right stick up
  a3+: Right stick down
</i18n>
