<template>
  <UiDrawerModal v-model:open="preview.isOpen" :title="event?.summary" :description="dateDescription">
    <template #content>
      <div class="space-y-3 p-4">
        <!-- Task completion -->
        <label
          v-if="master?.kind === 'task'"
          class="flex items-center gap-2 text-sm cursor-pointer"
          @click.prevent="toggleComplete"
        >
          <ShadcnCheckbox :model-value="!!master?.completedAt" />
          <span :class="master?.completedAt ? 'line-through opacity-60' : ''">
            {{ master?.completedAt ? t('completed') : t('markComplete') }}
          </span>
        </label>

        <!-- Time -->
        <div v-if="event && !event.allDay" class="flex items-center gap-2 text-sm">
          <Clock class="w-4 h-4 text-muted-foreground shrink-0" />
          <span>{{ formatClock(new Date(event.dtstart), settingsStore.timeFormat) }} – {{ formatClock(new Date(event.dtend), settingsStore.timeFormat) }}</span>
        </div>
        <div v-else-if="event?.allDay" class="flex items-center gap-2 text-sm">
          <Clock class="w-4 h-4 text-muted-foreground shrink-0" />
          <span>{{ t('allDay') }}</span>
        </div>

        <!-- Location -->
        <div v-if="event?.location" class="flex items-center gap-2 text-sm">
          <MapPin class="w-4 h-4 text-muted-foreground shrink-0" />
          <span>{{ event.location }}</span>
        </div>

        <!-- Calendar -->
        <div v-if="calendar" class="flex items-center gap-2 text-sm">
          <span
            class="w-2.5 h-2.5 rounded-full shrink-0"
            :style="{ backgroundColor: calendar.color }"
          />
          <span>{{ calendar.name }}</span>
        </div>

        <!-- Status (if not confirmed) -->
        <div v-if="event && event.status !== 'CONFIRMED'" class="flex items-center gap-2 text-sm">
          <Info class="w-4 h-4 text-muted-foreground shrink-0" />
          <span>{{ te(`status.${event.status.toLowerCase()}`) ? t(`status.${event.status.toLowerCase()}`) : event.status }}</span>
        </div>

        <!-- Description (truncated) -->
        <div v-if="event?.description" class="text-sm text-muted-foreground line-clamp-3">
          {{ event.description }}
        </div>

        <!-- URL -->
        <div v-if="event?.url" class="flex items-center gap-2 text-sm">
          <Link class="w-4 h-4 text-muted-foreground shrink-0" />
          <a
            v-if="safeUrl"
            :href="safeUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="text-primary hover:underline truncate"
          >
            {{ event.url }}
          </a>
          <span v-else class="truncate">{{ event.url }}</span>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex gap-2 w-full">
        <button
          class="text-destructive hover:text-destructive/80 px-3 py-2 transition-colors"
          @click="handleDelete"
        >
          <Trash2 class="w-4 h-4" />
        </button>
        <div class="flex-1" />
        <button
          class="text-muted-foreground px-3 py-2"
          @click="preview.close()"
        >
          {{ t('close') }}
        </button>
        <button
          class="bg-primary text-primary-foreground rounded-md px-4 py-2 hover:opacity-90 transition-opacity"
          @click="handleEdit"
        >
          {{ t('edit') }}
        </button>
      </div>
    </template>
  </UiDrawerModal>

  <UiDrawerModal
    v-model:open="showDeleteConfirm"
    :title="t(master?.kind === 'task' ? 'deleteConfirm.titleTask' : 'deleteConfirm.titleEvent')"
  >
    <template #content>
      <div class="space-y-2 p-4">
        <p class="font-semibold">{{ master?.summary || t('deleteConfirm.untitled') }}</p>
        <p class="text-sm text-muted-foreground">
          {{ master?.rrule ? t('deleteConfirm.descriptionRecurring') : t('deleteConfirm.description') }}
        </p>
      </div>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2 w-full">
        <button
          class="text-muted-foreground px-3 py-2"
          @click="showDeleteConfirm = false"
        >
          {{ t('deleteConfirm.cancel') }}
        </button>
        <button
          class="bg-destructive dark:bg-destructive/60 text-destructive-foreground rounded-md px-4 py-2 hover:opacity-90 transition-opacity"
          @click="executeDelete"
        >
          {{ t('deleteConfirm.confirm') }}
        </button>
      </div>
    </template>
  </UiDrawerModal>
</template>

<script setup lang="ts">
import { Clock, MapPin, Info, Link, Trash2 } from "@lucide/vue";
import { formatClock, parseEventInstant } from "~/lib/dates";
import { safeExternalUrl } from "~/lib/url";

const { t, te, locale } = useI18n();
const preview = useEventPreviewStore();
const eventsStore = useEventsStore();
const calendarsStore = useCalendarsStore();
const eventDrawer = useEventDrawerStore();
const settingsStore = useSettingsStore();

const master = computed(() => {
  if (!preview.eventId) return null;
  return eventsStore.getEvent(preview.eventId);
});

// For recurring events, show the clicked occurrence's date/time (the master's
// stored dtstart is the base date, possibly years ago).
const event = computed(() => {
  const m = master.value;
  if (!m) return null;
  const occ = preview.occurrenceStart;
  if (!occ || occ === m.dtstart) return m;
  return eventsStore.events.find((e) => e.id === m.id && e.dtstart === occ) ?? m;
});

const safeUrl = computed(() => safeExternalUrl(event.value?.url));

const calendar = computed(() => {
  if (!event.value) return null;
  return calendarsStore.getCalendar(event.value.calendarId);
});

const dateDescription = computed(() => {
  if (!event.value) return "";
  const dt = parseEventInstant(event.value.dtstart, event.value.allDay);
  return new Intl.DateTimeFormat(locale.value, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(dt);
});


function handleEdit() {
  const id = preview.eventId;
  preview.close();
  if (id) {
    eventDrawer.open(id);
  }
}

const showDeleteConfirm = ref(false);

function handleDelete() {
  if (!preview.eventId) return;
  showDeleteConfirm.value = true;
}

async function executeDelete() {
  const id = preview.eventId;
  if (!id) return;
  await eventsStore.deleteEventAsync(id);
  showDeleteConfirm.value = false;
  preview.close();
}

async function toggleComplete() {
  const id = preview.eventId;
  if (!id) return;
  preview.close();
  await eventsStore.completeTaskAsync(id);
}
</script>

<i18n lang="yaml">
de:
  allDay: Ganztägig
  close: Schließen
  edit: Bearbeiten
  markComplete: Als erledigt markieren
  completed: Erledigt
  status:
    tentative: Vorläufig
    cancelled: Abgesagt
    needs-action: Offen
    in-process: In Bearbeitung
    completed: Erledigt
  deleteConfirm:
    titleEvent: Termin löschen?
    titleTask: Aufgabe löschen?
    description: Wird unwiderruflich gelöscht.
    descriptionRecurring: Die gesamte Serie wird unwiderruflich gelöscht (alle Wiederholungen).
    untitled: (ohne Titel)
    confirm: Löschen
    cancel: Abbrechen
en:
  allDay: All day
  close: Close
  edit: Edit
  markComplete: Mark as complete
  completed: Completed
  status:
    tentative: Tentative
    cancelled: Cancelled
    needs-action: Open
    in-process: In progress
    completed: Completed
  deleteConfirm:
    titleEvent: Delete event?
    titleTask: Delete task?
    description: This will be permanently deleted.
    descriptionRecurring: The whole series will be permanently deleted (every occurrence).
    untitled: (untitled)
    confirm: Delete
    cancel: Cancel
</i18n>
