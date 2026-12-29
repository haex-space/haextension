<script setup lang="ts">
/** What the controls do at this moment, with the symbols of the device used last (FR-014). */
const props = defineProps<{
  /** A game that is played, or a list or menu. */
  context: "game" | "menu";
  /** The upper face button or typing searches. */
  search?: boolean;
  /** There is something to go back from. */
  back?: boolean;
  page?: boolean;
}>();

const { t } = useI18n();
const { mode } = useInputMode();

const hints = computed(() => {
  const gamepad = mode.value === "gamepad";
  if (props.context === "game") {
    return [
      { symbol: "Select + Start", name: undefined, label: t("end") },
      { symbol: "Select + ▲", name: t("selectTop"), label: t("menu") },
    ];
  }
  const hint = (symbol: string, name: string | undefined, label: string) => ({ symbol, name, label });
  return [
    hint(gamepad ? "✚" : "↑↓←→", t(gamepad ? "pad" : "arrows"), t("move")),
    hint(gamepad ? "▼" : "↵", t(gamepad ? "lower" : "enter"), t("choose")),
    ...(props.back ? [hint(gamepad ? "▶\uFE0E" : "Esc", t(gamepad ? "right" : "escape"), t("back"))] : []),
    ...(props.search ? [hint(gamepad ? "▲" : "A–Z", gamepad ? t("top") : undefined, t("search"))] : []),
    ...(props.page ? [hint(gamepad ? "LB RB" : t("pageKeys"), gamepad ? t("shoulders") : undefined, t("page"))] : []),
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
  arrows: Pfeiltasten
  pad: Steuerkreuz
  lower: Untere Aktionstaste
  right: Rechte Aktionstaste
  top: Obere Aktionstaste
  selectTop: Select und obere Aktionstaste
  shoulders: Schultertasten
  enter: Eingabetaste
  escape: Escape
  pageKeys: Bild ↑↓
  move: Bewegen
  choose: Wählen
  back: Zurück
  search: Suchen
  page: Blättern
  end: Spiel beenden
  menu: Menü
en:
  arrows: Arrow keys
  pad: Direction pad
  lower: Lower face button
  right: Right face button
  top: Upper face button
  selectTop: Select and upper face button
  shoulders: Shoulder buttons
  enter: Enter
  escape: Escape
  pageKeys: PgUp PgDn
  move: Move
  choose: Choose
  back: Back
  search: Search
  page: Page
  end: End game
  menu: Menu
</i18n>
