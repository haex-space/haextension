<script setup lang="ts">
import { CORE_COMMIT, CORE_NAME, CORE_SOURCE, LICENSE_FILES } from "~/lib/engine/core";

/** Name and licence of the emulator, and where its source is (FR-032). */
const open = defineModel<boolean>("open", { required: true });
const { t } = useI18n();
const { $haexVault } = useNuxtApp();

const REPOSITORY = "https://github.com/haex-space/haextension";
const version = computed(() => $haexVault?.client.extensionInfo?.version);
const file = ref<string>(LICENSE_FILES[0]);
const text = ref("");
let request = 0;

async function showAsync(name: string) {
  const current = ++request;
  file.value = name;
  text.value = "";
  try {
    const answer = await fetch(new URL(`licenses/${name}`, document.baseURI).href);
    if (!answer.ok) throw new Error(String(answer.status));
    const content = await answer.text();
    if (current === request) text.value = content;
  } catch (error) {
    console.error(`[haex-arcade] ${name} cannot be read:`, error);
    if (current === request) text.value = t("unreadable");
  }
}

watch(open, (now) => now && showAsync(file.value));

function openLink(url: string) {
  $haexVault?.client.web.openAsync(url).catch((error: unknown) => console.error("[haex-arcade] The link cannot be opened:", error));
}
</script>

<template>
  <ShadcnDialog v-model:open="open">
    <ShadcnDialogContent :close-label="t('close')" class="sm:max-w-2xl">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>Arcade {{ version }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ t("intro", { core: CORE_NAME }) }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>

      <div class="flex flex-col gap-1 text-sm">
        <p>{{ t("licence") }}</p>
        <p class="break-all text-muted-foreground">{{ t("commit", { commit: CORE_COMMIT }) }}</p>
      </div>

      <div class="flex flex-wrap gap-2">
        <ShadcnButton variant="secondary" :title="CORE_SOURCE" @click="openLink(CORE_SOURCE)">{{ t("coreSource") }}</ShadcnButton>
        <ShadcnButton variant="secondary" :title="REPOSITORY" @click="openLink(REPOSITORY)">{{ t("repository") }}</ShadcnButton>
      </div>

      <div class="flex flex-wrap gap-2">
        <ShadcnButton v-for="name in LICENSE_FILES" :key="name" :variant="file === name ? 'secondary' : 'outline'" @click="showAsync(name)">
          {{ name.replace(/\.(md|txt)$/, "") }}
        </ShadcnButton>
      </div>
      <pre tabindex="0" class="h-60 overflow-auto rounded-md bg-muted p-2 text-xs whitespace-pre-wrap">{{ text }}</pre>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<i18n lang="yaml">
de:
  intro: "Die Spiele laufen im Emulator {core}."
  licence: Der Emulator steht unter der MAME-Lizenz. Sie erlaubt nur nichtkommerzielle Nutzung; die Erweiterung ist kostenlos.
  commit: "Stand des Emulators: {commit}"
  coreSource: Quelltext des Emulators
  repository: Quelltext der Erweiterung
  unreadable: Der Text konnte nicht geladen werden.
  close: Schließen
en:
  intro: "The games run in the emulator {core}."
  licence: The emulator is under the MAME licence. It allows non-commercial use only; the extension is free.
  commit: "Version of the emulator: {commit}"
  coreSource: Source of the emulator
  repository: Source of the extension
  unreadable: The text could not be loaded.
  close: Close
</i18n>
