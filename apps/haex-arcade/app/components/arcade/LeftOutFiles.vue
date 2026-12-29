<script setup lang="ts">
import type { LeftOut } from "~/lib/library";

/** How many ZIPs are not listed as games, and on request which and why (FR-005). */
defineProps<{ files: LeftOut[] }>();

const { t } = useI18n();
const open = ref(false);
</script>

<template>
  <ShadcnButton variant="link" class="self-center text-muted-foreground" @click="open = true">
    {{ t("count", { n: files.length }, files.length) }}
  </ShadcnButton>
  <ShadcnDialog v-model:open="open">
    <ShadcnDialogContent :close-label="t('close')">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ t("title") }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ t("intro") }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>
      <ul tabindex="0" class="max-h-80 overflow-auto text-sm">
        <li v-for="file in files" :key="file.name" class="flex justify-between gap-3 py-1">
          <span class="min-w-0 truncate">{{ file.name }}</span>
          <span class="text-muted-foreground">{{ t(file.reason) }}</span>
        </li>
      </ul>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<i18n lang="yaml">
de:
  count: "{n} Datei ausgelassen | {n} Dateien ausgelassen"
  title: Ausgelassene Dateien
  intro: Diese ZIP-Dateien stehen nicht als Spiel in der Liste.
  unknown: unbekannt
  system: Systemdatei
  close: Schließen
en:
  count: "{n} file left out | {n} files left out"
  title: Files left out
  intro: These ZIP files are not listed as games.
  unknown: unknown
  system: system file
  close: Close
</i18n>
