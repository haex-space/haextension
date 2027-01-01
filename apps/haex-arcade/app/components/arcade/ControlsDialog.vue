<script setup lang="ts">
import type { Game } from "~/lib/library";

/** The controls page, opened from the list for the selected game (FR-027). */
const open = defineModel<boolean>("open", { required: true });
const props = defineProps<{ game?: Game }>();
const { t } = useI18n();
const settings = useSettingsStore();

const state = ref<"loading" | "ready" | "failed">("loading");

watch(open, async (now) => {
  if (!now) return;
  state.value = "loading";
  try {
    await settings.loadAsync();
    if (props.game) await settings.loadGameLayoutAsync(props.game.name);
    state.value = "ready";
  } catch (error) {
    console.error("[haex-arcade] The controls cannot be read:", error);
    state.value = "failed";
  }
});
</script>

<template>
  <ShadcnDialog v-model:open="open">
    <ShadcnDialogContent :close-label="t('close')" class="flex h-[min(44rem,calc(100dvh-2rem))] flex-col sm:max-w-2xl">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ t("title") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ t("intro") }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <div class="-mx-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2 py-1 [scrollbar-gutter:stable]">
        <ArcadeControlsPage v-if="state === 'ready'" :game="game" />
        <ShadcnAlert v-else-if="state === 'failed'" :title="t('failed')">{{ t("failedHint") }}</ShadcnAlert>
      </div>
      <ArcadeHintBar context="menu" back :class="{ invisible: isCapturing() }" />
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<i18n lang="yaml">
de:
  title: Steuerung
  intro: Wähle eine Aktion und drücke dann die Taste oder den Knopf dafür.
  failed: Die Belegung konnte nicht gelesen werden
  failedHint: Schließe diesen Dialog und öffne ihn noch einmal.
  close: Schließen
en:
  title: Controls
  intro: Choose an action, then press the key or button for it.
  failed: The controls could not be read
  failedHint: Close this dialog and open it again.
  close: Close
</i18n>
