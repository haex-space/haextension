<script setup lang="ts">
import { padIdOf } from "~/composables/useGamepads";
import { withSelect } from "~/lib/hints";

/** What the controls do at this moment, with the symbols of the device used last (FR-014). */
const props = defineProps<{
  /** A game that is played, or a list or menu. */
  context: "game" | "menu";
  /** Typing searches. */
  search?: boolean;
  /** There is something to go back from. */
  back?: boolean;
  page?: boolean;
  /** The slot the combinations of a game use. */
  slotNumber?: number;
}>();

const { t, locale } = useI18n();
const { mode } = useInputMode();

const hints = computed(() => {
  if (props.context === "game") {
    return [
      { symbol: withSelect(5, padIdOf(0)), name: t("selectRight"), label: t("save", { n: props.slotNumber }) },
      { symbol: withSelect(4, padIdOf(0)), name: t("selectLeft"), label: t("load", { n: props.slotNumber }) },
      { symbol: "Select + ← →", name: t("selectSides"), label: t("slot") },
    ];
  }
  const hint = (symbol: string, name: string | undefined, label: string) => ({ symbol, name, label });
  return [
    hint("↑↓←→", t("arrows"), t("move")),
    hint("↵", t("enter"), t("choose")),
    ...(props.back ? [hint("Esc", t("escape"), t("back"))] : []),
    ...(props.search ? [hint("A–Z", undefined, t("search"))] : []),
    ...(props.page ? [hint(t("pageKeys"), undefined, t("page"))] : []),
  ];
});
</script>

<template>
  <UiControllerHints v-if="context === 'menu' && mode === 'gamepad'" :language="locale" :back="back" :page="page" />
  <div v-else class="flex flex-wrap justify-center gap-x-4 gap-y-2">
    <UiKeyHint v-for="hint in hints" :key="hint.label" :symbol="hint.symbol" :name="hint.name" :label="hint.label" />
  </div>
</template>

<i18n lang="yaml">
de:
  arrows: Pfeiltasten
  selectRight: Select und rechte Schultertaste
  selectLeft: Select und linke Schultertaste
  selectSides: Select und links oder rechts
  enter: Eingabetaste
  escape: Escape
  pageKeys: Bild ↑↓
  move: Bewegen
  choose: Wählen
  back: Zurück
  search: Suchen
  page: Blättern
  save: "Auf Platz {n} speichern"
  load: "Platz {n} laden"
  slot: Anderer Platz
en:
  arrows: Arrow keys
  selectRight: Select and right shoulder button
  selectLeft: Select and left shoulder button
  selectSides: Select and left or right
  enter: Enter
  escape: Escape
  pageKeys: PgUp PgDn
  move: Move
  choose: Choose
  back: Back
  search: Search
  page: Page
  save: "Save to slot {n}"
  load: "Load slot {n}"
  slot: Other slot
</i18n>
