<script setup lang="ts">
import type { StartProblem } from "~/lib/engine/messages";

/** Why a game does not start or stopped, in the person's language (FR-009). */
const props = defineProps<{
  title: string;
  problem: StartProblem | null;
  /** Parent and system ZIPs of the game that are not in the folder. */
  missingFiles: string[];
  /** The game was running when it failed. */
  stopped: boolean;
  /** The game has loaded and can be started in spite of the problem. */
  canStart: boolean;
}>();

const emit = defineEmits<{ anyway: []; back: [] }>();
const { t } = useI18n();

const text = computed(() => {
  if (props.stopped) return t("stopped");
  switch (props.problem?.kind) {
    case "damaged":
      return t("damaged");
    case "missing":
      // A missing parent or system ZIP explains the files missing in it.
      return props.missingFiles.length
        ? t("missingZips", { files: props.missingFiles.join(", ") })
        : t("missingRoms", { files: props.problem.files.join(", ") });
    case "otherVersion":
      return t("otherVersion");
    default:
      return t("unknown");
  }
});
const detail = computed(() => (props.problem?.kind === "unknown" ? props.problem.text : ""));
</script>

<template>
  <div role="alert" class="flex max-h-full w-full max-w-lg flex-col gap-4 overflow-auto rounded-lg border bg-card p-6 text-card-foreground">
    <h2 class="text-lg font-semibold">{{ title }}</h2>
    <p>{{ text }}</p>
    <pre v-if="detail" class="max-h-40 overflow-auto rounded-md bg-muted p-2 text-xs whitespace-pre-wrap">{{ detail }}</pre>
    <div class="flex justify-end gap-2">
      <ShadcnButton :variant="canStart ? 'secondary' : 'default'" autofocus @click="emit('back')">{{ t("back") }}</ShadcnButton>
      <ShadcnButton v-if="canStart" @click="emit('anyway')">{{ t("anyway") }}</ShadcnButton>
    </div>
  </div>
</template>

<i18n lang="yaml">
de:
  stopped: Das Spiel ist abgestürzt.
  damaged: Die ZIP-Datei ist beschädigt.
  missingZips: "Im Ordner fehlt: {files}"
  missingRoms: "Der ZIP-Datei fehlen Teile: {files}"
  otherVersion: Diese Dateien stammen aus einer anderen Version des Spiels. Es läuft womöglich nicht richtig.
  unknown: Das Spiel lässt sich nicht starten.
  back: Zurück zur Liste
  anyway: Trotzdem starten
en:
  stopped: The game crashed.
  damaged: The ZIP file is damaged.
  missingZips: "Missing in the folder: {files}"
  missingRoms: "Parts are missing from the ZIP file: {files}"
  otherVersion: These files are from another version of the game. It may not work properly.
  unknown: The game cannot be started.
  back: Back to the list
  anyway: Start anyway
</i18n>
