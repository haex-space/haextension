<script setup lang="ts">
/** Says that the automatic state or the high scores of the last game were not saved (FR-020). */
defineProps<{ problem: "tooLarge" | "failed" | null }>();
const { t } = useI18n();
</script>

<template>
  <ShadcnAlert v-if="problem" variant="warning">
    <ShadcnAlertTitle>{{ t("title") }}</ShadcnAlertTitle>
    <ShadcnAlertDescription>{{ t(problem) }}</ShadcnAlertDescription>
  </ShadcnAlert>
</template>

<i18n lang="yaml">
de:
  title: Nicht gespeichert
  tooLarge: Der Spielstand dieses Spiels ist zu groß. Beim nächsten Start lässt sich das Spiel nicht an dieser Stelle fortsetzen.
  failed: haex-vault konnte den Spielstand oder die Bestenliste nicht speichern. Was vorher gespeichert war, ist noch da.
en:
  title: Not saved
  tooLarge: The state of this game is too large. The next time, the game cannot go on from this point.
  failed: haex-vault could not save the state or the high scores. What was saved before is still there.
</i18n>
