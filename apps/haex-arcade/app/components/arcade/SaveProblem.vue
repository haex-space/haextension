<script setup lang="ts">
import type { SaveProblem } from "~/composables/useEngine";

/** Says that the automatic state or the high scores of a game were not saved (FR-020). */
const props = defineProps<{ problem: SaveProblem | null }>();
const library = useLibraryStore();

const title = computed(() => {
  const { state } = library;
  const games = state.kind === "ready" ? state.library.games : [];
  return games.find((game) => game.name === props.problem?.game)?.title ?? props.problem?.game;
});
const { t } = useI18n();
</script>

<template>
  <ShadcnAlert v-if="problem" variant="warning">
    <ShadcnAlertTitle>{{ t("title", { game: title }) }}</ShadcnAlertTitle>
    <ShadcnAlertDescription>{{ t(problem.reason) }}</ShadcnAlertDescription>
  </ShadcnAlert>
</template>

<i18n lang="yaml">
de:
  title: "Nicht gespeichert: {game}"
  tooLarge: Der Spielstand dieses Spiels ist zu groß. Beim nächsten Start lässt sich das Spiel nicht an dieser Stelle fortsetzen.
  failed: haex-vault konnte den Spielstand oder die Bestenliste nicht speichern. Was vorher gespeichert war, ist noch da.
en:
  title: "Not saved: {game}"
  tooLarge: The state of this game is too large. The next time, the game cannot go on from this point.
  failed: haex-vault could not save the state or the high scores. What was saved before is still there.
</i18n>
