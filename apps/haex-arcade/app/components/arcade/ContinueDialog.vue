<script setup lang="ts">
import type { Shape } from "~/lib/screen";
import { mayLoad, type SavedState } from "~/lib/states";

/** Asks at the start whether to go on where the game ended (FR-020). */
const props = defineProps<{
  /** The automatic state. */
  state: SavedState;
  shape: Shape | null;
  /** The last attempt to go on failed. */
  failed: boolean;
  /** The state is being read. */
  busy: boolean;
}>();
const emit = defineEmits<{ back: []; anew: []; resume: [] }>();

const { t, d } = useI18n();
const fits = computed(() => mayLoad(props.state));
const first = ref<{ $el: HTMLElement } | null>(null);
onMounted(() => first.value?.$el.focus());
</script>

<template>
  <div class="flex items-center gap-4">
    <ArcadeStatePicture :state="state" :shape="shape" :width="128" :height="96" />
    <div class="text-sm">
      <p>{{ t("ended", { time: d(new Date(state.savedAt), { dateStyle: "medium", timeStyle: "short" }) }) }}</p>
      <p v-if="failed" role="alert">{{ t("failed") }}</p>
      <p v-if="!fits">{{ t("otherVersion") }}</p>
      <p v-else class="text-muted-foreground">{{ t("notice") }}</p>
    </div>
  </div>
  <div class="flex flex-wrap justify-end gap-2">
    <ShadcnButton variant="secondary" @click="emit('back')">{{ t("back") }}</ShadcnButton>
    <template v-if="fits">
      <ShadcnButton variant="secondary" :disabled="busy" @click="emit('anew')">{{ t("anew") }}</ShadcnButton>
      <ShadcnButton ref="first" :disabled="busy" @click="emit('resume')">{{ t("resume") }}</ShadcnButton>
    </template>
    <ShadcnButton v-else ref="first" @click="emit('anew')">{{ t("anew") }}</ShadcnButton>
  </div>
</template>

<i18n lang="yaml">
de:
  ended: "Zuletzt gespielt bis {time}."
  notice: Beim Weiterspielen zeigt der Emulator zuerst etwa acht Sekunden lang seinen Hinweis.
  failed: Der Spielstand ließ sich nicht laden. Er ist noch da.
  otherVersion: Der Spielstand stammt von einer anderen Version des Emulators, deshalb geht es nur von vorn.
  back: Zurück zur Liste
  anew: Neu beginnen
  resume: Weiterspielen
en:
  ended: "Played last until {time}."
  notice: When you continue, the emulator first shows its notice for about eight seconds.
  failed: The state could not be loaded. It is still there.
  otherVersion: The state is from another version of the emulator, so the game can only start anew.
  back: Back to the list
  anew: Start anew
  resume: Continue
</i18n>
