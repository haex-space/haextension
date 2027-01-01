<script setup lang="ts">
import { ArrowLeft, Maximize, Minimize, Volume2, VolumeX } from "@lucide/vue";
import type { SaveProblem } from "~/composables/useEngine";
import type { Layout } from "~/lib/layout";
import type { SoundSettings } from "~/lib/settings";

/**
 * The menu of a game the person paused (FR-011). Closing it goes on with the game. The slots
 * `states` and `controls` are its other pages.
 */
const props = defineProps<{
  open: boolean;
  title: string;
  sound: SoundSettings;
  layout: Layout;
  fps: number;
  canFullscreen: boolean;
  fullscreen: boolean;
  /** Sample ZIPs the game can use that are not in `samples`. */
  missingSamples: string[];
  saveProblems: SaveProblem[];
  /** What a save or load did; the page of states shows it itself. */
  message: string | null;
}>();

const emit = defineEmits<{
  resume: [];
  restart: [];
  end: [];
  sound: [value: SoundSettings];
  fullscreen: [];
}>();

const { t } = useI18n();
const { mode } = useInputMode();

const page = ref<"menu" | "states" | "controls">("menu");
const body = ref<HTMLElement | null>(null);

watch(() => props.open, (open) => open && (page.value = "menu"));
// The button that turned the page is gone, so the focus goes to the first one of the new page.
watch(page, () => props.open && body.value?.querySelector("button")?.focus(), { flush: "post" });

/** Back leads to the menu before it leads to the game. */
function onEscape(event: Event) {
  if (page.value === "menu") return;
  event.preventDefault();
  page.value = "menu";
}

const volume = computed({
  get: () => [Math.round(props.sound.volume * 100)],
  set: ([percent]) => emit("sound", { ...props.sound, volume: (percent ?? 0) / 100 }),
});
</script>

<template>
  <ShadcnDialog :open="open" @update:open="(value: boolean) => !value && emit('resume')">
    <ShadcnDialogContent :close-label="t('resume')" class="flex h-[min(40rem,calc(100dvh-2rem))] flex-col" @escape-key-down="onEscape">
      <ShadcnDialogHeader>
        <ShadcnDialogTitle>{{ title }}</ShadcnDialogTitle>
        <ShadcnDialogDescription>{{ t(page === "menu" ? "paused" : page) }}</ShadcnDialogDescription>
      </ShadcnDialogHeader>

      <div ref="body" class="-mx-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2 py-1 [scrollbar-gutter:stable]">
        <template v-if="page !== 'menu'">
          <ShadcnButton variant="ghost" class="self-start" @click="page = 'menu'">
            <ArrowLeft />
            {{ t("back") }}
          </ShadcnButton>
          <slot :name="page" />
        </template>

        <template v-else>
          <div class="flex flex-col gap-2">
            <ShadcnButton autofocus @click="emit('resume')">{{ t("resume") }}</ShadcnButton>
            <ShadcnButton variant="secondary" @click="emit('restart')">{{ t("restart") }}</ShadcnButton>
            <ShadcnButton variant="secondary" @click="page = 'states'">{{ t("states") }}</ShadcnButton>
            <ShadcnButton variant="secondary" @click="page = 'controls'">{{ t("controls") }}</ShadcnButton>
            <ShadcnButton v-if="canFullscreen" variant="secondary" @click="emit('fullscreen')">
              <Minimize v-if="fullscreen" />
              <Maximize v-else />
              {{ fullscreen ? t("leaveFullscreen") : t("fullscreen") }}
            </ShadcnButton>
            <ShadcnButton variant="secondary" @click="emit('end')">{{ t("end") }}</ShadcnButton>
          </div>

          <div class="flex items-center gap-3">
            <ShadcnButton variant="ghost" :aria-label="sound.muted ? t('unmute') : t('mute')" :title="sound.muted ? t('unmute') : t('mute')" @click="emit('sound', { ...sound, muted: !sound.muted })">
              <VolumeX v-if="sound.muted" />
              <Volume2 v-else />
            </ShadcnButton>
            <ShadcnSlider v-model="volume" :max="100" :step="5" :aria-label="t('volume')" class="flex-1" />
          </div>
          <p v-if="message" role="status" class="text-sm">{{ message }}</p>
          <ArcadeSaveProblem v-for="problem in saveProblems" :key="problem.game" :problem="problem" />
        </template>
      </div>

      <ArcadeHintBar v-if="mode === 'gamepad'" context="menu" back :class="{ invisible: isCapturing() }" />
      <ArcadeKeyHints v-else-if="page === 'menu'" :layout="layout" device="keys" />
      <ArcadeHintBar v-else context="menu" back :class="{ invisible: isCapturing() }" />

      <div v-if="page === 'menu'" class="text-xs text-muted-foreground">
        <p>{{ t("fps", { fps: fps ? fps.toFixed(1) : "–" }) }}</p>
        <p v-if="missingSamples.length">{{ t("samples", { files: missingSamples.join(", ") }) }}</p>
      </div>
    </ShadcnDialogContent>
  </ShadcnDialog>
</template>

<i18n lang="yaml">
de:
  paused: Pause
  resume: Weiter
  states: Spielstände
  controls: Steuerung
  back: Zurück zum Menü
  restart: Neu starten
  fullscreen: Vollbild
  leaveFullscreen: Vollbild beenden
  end: Spiel beenden
  mute: Ton aus
  unmute: Ton an
  volume: Lautstärke
  fps: "Bilder pro Sekunde: {fps}"
  samples: "Für manche Töne fehlen Dateien im Ordner samples: {files}"
en:
  paused: Paused
  resume: Resume
  states: Saved states
  controls: Controls
  back: Back to the menu
  restart: Restart
  fullscreen: Full screen
  leaveFullscreen: Leave full screen
  end: End game
  mute: Mute
  unmute: Unmute
  volume: Volume
  fps: "Frames per second: {fps}"
  samples: "Files for some sounds are missing in the folder samples: {files}"
</i18n>
