<script setup lang="ts">
import { Trash2 } from "@lucide/vue";
import type { Shape } from "~/lib/screen";
import { bySlot, mayLoad, type SavedState, type Slot } from "~/lib/states";

/** The five slots of a paused game: save, load, delete (FR-019). */
const props = defineProps<{
  states: SavedState[];
  /** Null until the first frame of the game ran. */
  hasStates: boolean | null;
  /** The start-up notice is over and nothing waits to be loaded. */
  canSave: boolean;
  /** The slot the combinations of the gamepad use. */
  selected: Slot;
  shape: Shape | null;
  /** What the last action did, or why it failed. */
  message: string | null;
}>();

const emit = defineEmits<{ save: [slot: Slot]; load: [slot: Slot]; remove: [slot: Slot] }>();

const { t, d } = useI18n();

const slots = computed(() => bySlot(props.states));
const question = shallowRef<{ action: "save" | "remove"; slot: Slot } | null>(null);
/** Kept while the dialog closes, so its text does not change on the way out. */
const asked = shallowRef<typeof question.value>(null);
const asking = computed({ get: () => question.value !== null, set: (value) => !value && (question.value = null) });

function ask(action: "save" | "remove", slot: Slot) {
  asked.value = question.value = { action, slot };
}

function save(slot: Slot, used: boolean) {
  if (used) ask("save", slot);
  else emit("save", slot);
}

function confirm() {
  const { action, slot } = asked.value!;
  if (action === "save") emit("save", slot);
  else emit("remove", slot);
}
</script>

<template>
  <p v-if="hasStates === false" class="text-sm">{{ t("unsupported") }}</p>
  <template v-else>
    <ul class="flex flex-col gap-2">
      <li v-for="{ slot, state } in slots" :key="slot" class="flex items-center gap-3">
        <ArcadeStatePicture :state="state" :shape="shape" :width="64" :height="48" />
        <div class="min-w-0 flex-1 text-sm">
          <p class="font-medium">
            {{ t("slot", { n: slot }) }}
            <ShadcnBadge v-if="slot === selected" variant="outline">{{ t("selected") }}</ShadcnBadge>
          </p>
          <p class="text-xs text-muted-foreground">
            {{ state ? d(new Date(state.savedAt), { dateStyle: "medium", timeStyle: "short" }) : t("empty") }}
          </p>
          <p v-if="state && !mayLoad(state)" class="text-xs text-muted-foreground">{{ t("otherVersion") }}</p>
        </div>
        <ShadcnButton size="sm" variant="secondary" :disabled="!canSave" :aria-label="t('saveTo', { n: slot })" @click="save(slot, state !== null)">{{ t("save") }}</ShadcnButton>
        <ShadcnButton v-if="state && mayLoad(state)" size="sm" variant="outline" :aria-label="t('loadFrom', { n: slot })" @click="emit('load', slot)">{{ t("load") }}</ShadcnButton>
        <ShadcnButton v-if="state" size="sm" variant="ghost" :aria-label="t('removeFrom', { n: slot })" :title="t('remove')" @click="ask('remove', slot)">
          <Trash2 />
        </ShadcnButton>
      </li>
    </ul>
    <p v-if="!canSave" class="text-xs text-muted-foreground">{{ t("notYet") }}</p>
  </template>
  <p role="status" class="min-h-5 text-sm">{{ message }}</p>

  <ShadcnAlertDialog v-model:open="asking">
    <ShadcnAlertDialogContent>
      <ShadcnAlertDialogHeader>
        <ShadcnAlertDialogTitle>{{ asked && t(asked.action === "save" ? "overwrite" : "removeQuestion", { n: asked.slot }) }}</ShadcnAlertDialogTitle>
        <ShadcnAlertDialogDescription>{{ t("gone") }}</ShadcnAlertDialogDescription>
      </ShadcnAlertDialogHeader>
      <ShadcnAlertDialogFooter>
        <ShadcnAlertDialogCancel>{{ t("cancel") }}</ShadcnAlertDialogCancel>
        <ShadcnAlertDialogAction @click="confirm">{{ t(asked?.action === "remove" ? "remove" : "overwriteAction") }}</ShadcnAlertDialogAction>
      </ShadcnAlertDialogFooter>
      <ArcadeHintBar context="menu" back />
    </ShadcnAlertDialogContent>
  </ShadcnAlertDialog>
</template>

<i18n lang="yaml">
de:
  unsupported: Der Emulator kann für dieses Spiel keine Spielstände speichern.
  slot: "Platz {n}"
  selected: gewählt
  empty: leer
  otherVersion: Von einer anderen Version des Emulators. Er lässt sich nicht laden.
  save: Speichern
  load: Laden
  remove: Löschen
  saveTo: "Auf Platz {n} speichern"
  loadFrom: "Platz {n} laden"
  removeFrom: "Platz {n} löschen"
  notYet: Speichern geht erst, wenn der Starthinweis des Emulators vorbei ist.
  overwrite: "Platz {n} überschreiben?"
  overwriteAction: Überschreiben
  removeQuestion: "Platz {n} löschen?"
  gone: Der bisherige Spielstand ist danach auf allen Geräten weg.
  cancel: Abbrechen
en:
  unsupported: The emulator cannot save states for this game.
  slot: "Slot {n}"
  selected: selected
  empty: empty
  otherVersion: From another version of the emulator. It cannot be loaded.
  save: Save
  load: Load
  remove: Delete
  saveTo: "Save to slot {n}"
  loadFrom: "Load slot {n}"
  removeFrom: "Delete slot {n}"
  notYet: Saving works once the start-up notice of the emulator is over.
  overwrite: "Overwrite slot {n}?"
  overwriteAction: Overwrite
  removeQuestion: "Delete slot {n}?"
  gone: The state saved there is then gone on all devices.
  cancel: Cancel
</i18n>
