<script setup lang="ts">
/** What the controls do at this moment, with the symbols of the device used last (FR-014). */
const props = defineProps<{
  /** A game that is played, or a list or menu. */
  context: "game" | "menu";
  /** The upper face button or typing searches. */
  search?: boolean;
  /** The left face button opens the controls of the selected game; without a gamepad there is a button for it. */
  controls?: boolean;
  /** There is something to go back from. */
  back?: boolean;
  page?: boolean;
  /** The game has saved states; the combinations use this slot. */
  slotNumber?: number;
}>();

const { t } = useI18n();
const { mode } = useInputMode();

const hints = computed(() => {
  const gamepad = mode.value === "gamepad";
  if (props.context === "game") {
    return [
      { symbol: "Select + Start", name: undefined, label: t("end") },
      { symbol: "Select + ▲", name: t("selectTop"), label: t("menu") },
      ...(props.slotNumber
        ? [
            { symbol: "Select + RB", name: t("selectRight"), label: t("save", { n: props.slotNumber }) },
            { symbol: "Select + LB", name: t("selectLeft"), label: t("load", { n: props.slotNumber }) },
            { symbol: "Select + ← →", name: t("selectSides"), label: t("slot") },
          ]
        : []),
    ];
  }
  const hint = (symbol: string, name: string | undefined, label: string) => ({ symbol, name, label });
  return [
    hint(gamepad ? "✚" : "↑↓←→", t(gamepad ? "pad" : "arrows"), t("move")),
    hint(gamepad ? "▼" : "↵", t(gamepad ? "lower" : "enter"), t("choose")),
    ...(props.back ? [hint(gamepad ? "►" : "Esc", t(gamepad ? "right" : "escape"), t("back"))] : []),
    ...(props.search ? [hint(gamepad ? "▲" : "A–Z", gamepad ? t("top") : undefined, t("search"))] : []),
    ...(props.controls && gamepad ? [hint("◄", t("left"), t("controls"))] : []),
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
  left: Linke Aktionstaste
  selectTop: Select und obere Aktionstaste
  selectRight: Select und rechte Schultertaste
  selectLeft: Select und linke Schultertaste
  selectSides: Select und links oder rechts
  shoulders: Schultertasten
  enter: Eingabetaste
  escape: Escape
  pageKeys: Bild ↑↓
  move: Bewegen
  choose: Wählen
  back: Zurück
  search: Suchen
  controls: Steuerung
  page: Blättern
  save: "Auf Platz {n} speichern"
  load: "Platz {n} laden"
  slot: Anderer Platz
  end: Spiel beenden
  menu: Menü
en:
  arrows: Arrow keys
  pad: Direction pad
  lower: Lower face button
  right: Right face button
  top: Upper face button
  left: Left face button
  selectTop: Select and upper face button
  selectRight: Select and right shoulder button
  selectLeft: Select and left shoulder button
  selectSides: Select and left or right
  shoulders: Shoulder buttons
  enter: Enter
  escape: Escape
  pageKeys: PgUp PgDn
  move: Move
  choose: Choose
  back: Back
  search: Search
  controls: Controls
  page: Page
  save: "Save to slot {n}"
  load: "Load slot {n}"
  slot: Other slot
  end: End game
  menu: Menu
</i18n>
