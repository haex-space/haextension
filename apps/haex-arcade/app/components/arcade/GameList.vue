<script setup lang="ts">
import { useVirtualList } from "@vueuse/core";
import { FolderOpen, Gamepad2, Info, RefreshCw } from "@lucide/vue";
import type { FolderState } from "~/lib/folder";
import type { Game } from "~/lib/library";
import { listRows } from "~/lib/search";

/** The games of the folder, and every state on the way there (FR-004, FR-005). */
const props = defineProps<{
  state: FolderState;
  loading: boolean;
  /** Why reading failed, if it did. */
  error: string | null;
  /** The row selected last, by its key. */
  selected: string | null;
  /** Names of the games played last, newest first. */
  recent: string[];
}>();
const query = defineModel<string>("query", { required: true });

const emit = defineEmits<{
  choose: [];
  refresh: [];
  select: [key: string];
  play: [game: Game];
  about: [];
  controls: [game?: Game];
}>();

const { t } = useI18n();

const games = computed(() => (props.state.kind === "ready" ? props.state.library.games : []));
const leftOut = computed(() => (props.state.kind === "ready" ? props.state.library.leftOut : []));
const rows = computed(() => listRows(games.value, props.recent, query.value));
const gameRows = computed(() => rows.value.flatMap((row) => (row.game ? [row] : [])));
const current = computed(() => gameRows.value.find((row) => row.key === props.selected) ?? gameRows.value[0]);

// Set on the rows in pixels: the host's spacing tokens would make a utility class taller than the virtual list assumes.
const ROW = 56;
const rowStyle = { height: `${ROW}px` };
const PAGE = 8;
const { list, containerProps, wrapperProps, scrollTo } = useVirtualList(rows, { itemHeight: ROW, overscan: 8 });
const container = containerProps.ref;
const search = ref<{ $el: HTMLInputElement } | null>(null);

/** The row to scroll to, with the heading above it if it has one. */
function topOf(key: string | undefined) {
  const at = Math.max(0, rows.value.findIndex((row) => row.key === key));
  return rows.value[at - 1]?.heading ? at - 1 : at;
}

/**
 * Moves the selection and keeps it in view; the rows outside the view are not in the page. False at
 * the end of the list, where the arrows lead out of it.
 */
function move(by: number) {
  if (!gameRows.value.length) return false;
  const from = Math.max(0, gameRows.value.findIndex((row) => row.key === current.value?.key));
  const next = gameRows.value[Math.min(gameRows.value.length - 1, Math.max(0, from + by))]!;
  if (next.key === current.value?.key) return false;
  emit("select", next.key);
  const view = container.value;
  if (!view) return true;
  const at = rows.value.findIndex((row) => row.key === next.key);
  if (topOf(next.key) * ROW < view.scrollTop) scrollTo(topOf(next.key));
  else if ((at + 1) * ROW > view.scrollTop + view.clientHeight) view.scrollTop = (at + 1) * ROW - view.clientHeight;
  return true;
}

function play(row = current.value) {
  if (!row) return;
  emit("select", row.key);
  emit("play", row.game);
}

const KEYS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -PAGE, PageDown: PAGE };

/** Shared by the list and the search field. */
function onKeydown(event: KeyboardEvent) {
  const by = KEYS[event.code];
  if (by !== undefined) {
    if (move(by)) event.preventDefault();
  } else if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    play();
  }
}

/** Typing in the list searches. */
function onListKeydown(event: KeyboardEvent) {
  if (/^[\p{L}\p{N}]$/u.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    query.value += event.key;
    search.value?.$el.focus();
  } else onKeydown(event);
}

function clearSearch() {
  query.value = "";
  container.value?.focus();
}

/** Takes the key only if there is a search to clear. */
function onEscape(event: KeyboardEvent) {
  if (!query.value) return;
  event.preventDefault();
  clearSearch();
}

const letters = ref(false);
const navigate = useGamepadNavigation({
  search: () => games.value.length && (letters.value = true),
  // The way to the button above the list would change the selected game.
  controls: () => games.value.length && emit("controls", current.value?.game),
});
useGamepads(navigate);

watch(query, () => scrollTo(topOf(current.value?.key)), { flush: "post" });

// Coming back from a game, the list shows it again and takes the keys.
watch(
  container,
  (view) => {
    if (!view) return;
    view.focus();
    scrollTo(topOf(current.value?.key));
  },
  { flush: "post" },
);
</script>

<template>
  <div class="mx-auto flex h-full w-full max-w-3xl flex-col gap-3 p-4">
    <header class="flex items-center gap-2">
      <h1 class="flex-1 text-lg font-semibold">{{ t("title") }}</h1>
      <template v-if="state.kind !== 'none'">
        <ShadcnButton variant="ghost" :disabled="loading" @click="emit('refresh')">
          <RefreshCw :class="{ 'animate-spin': loading }" />
          {{ t("refresh") }}
        </ShadcnButton>
        <ShadcnButton variant="ghost" @click="emit('choose')">
          <FolderOpen />
          {{ t("folder") }}
        </ShadcnButton>
      </template>
      <ShadcnButton variant="ghost" @click="emit('controls', current?.game)">
        <Gamepad2 />
        {{ t("controls") }}
      </ShadcnButton>
      <ShadcnButton variant="ghost" :aria-label="t('about')" :title="t('about')" @click="emit('about')">
        <Info />
      </ShadcnButton>
    </header>

    <ShadcnAlert v-if="error" :title="t('failed')">
      <p>{{ error }}</p>
      <ShadcnButton variant="secondary" class="mt-2" @click="emit('refresh')">{{ t("again") }}</ShadcnButton>
    </ShadcnAlert>

    <template v-if="state.kind === 'ready' && games.length">
      <ShadcnInput ref="search" v-model="query" type="search" :placeholder="t('search')" :aria-label="t('search')" @keydown="onKeydown" @keydown.escape="onEscape" />

      <div v-bind="containerProps" tabindex="0" autofocus role="listbox" :aria-label="t('games')" :aria-activedescendant="current ? `game-${current.key}` : undefined" class="min-h-0 flex-1 rounded-lg border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" @keydown="onListKeydown" @keydown.escape="onEscape">
        <p v-if="!rows.length" class="p-4 text-center text-sm text-muted-foreground">{{ t("noMatch") }}</p>
        <div v-bind="wrapperProps">
          <template v-for="{ data: row } in list" :key="row.key">
            <p v-if="row.heading" role="presentation" :style="rowStyle" class="flex items-end px-3 pb-2 text-xs font-semibold text-muted-foreground uppercase">{{ t(row.heading) }}</p>
            <button
              v-else
              :id="`game-${row.key}`"
              type="button"
              tabindex="-1"
              :style="rowStyle"
              role="option"
              :aria-selected="row.key === current?.key"
              class="flex w-full items-center gap-3 px-3 text-left hover:bg-hover aria-selected:bg-primary/10"
              @click="play(row)"
            >
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium">{{ row.game.title }}</span>
                <span class="block truncate text-xs text-muted-foreground">{{ [row.game.year, row.game.maker].filter(Boolean).join(" · ") }}</span>
              </span>
              <ShadcnBadge v-if="!row.game.working" variant="secondary">{{ t("notWorking") }}</ShadcnBadge>
            </button>
          </template>
        </div>
      </div>
    </template>

    <ShadcnSkeleton v-else-if="loading" class="h-14 w-full" />

    <div v-else-if="!error" class="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <template v-if="state.kind === 'none'">
        <p class="max-w-md">{{ t("welcome") }}</p>
        <p class="max-w-md text-sm text-muted-foreground">{{ t("ownFiles") }}</p>
        <ShadcnButton autofocus @click="emit('choose')">{{ t("chooseFolder") }}</ShadcnButton>
      </template>
      <template v-else-if="state.kind === 'needsPermission'">
        <p class="max-w-md">{{ t("needsPermission") }}</p>
        <ShadcnButton autofocus @click="emit('refresh')">{{ t("allow") }}</ShadcnButton>
      </template>
      <template v-else-if="state.kind === 'refused'">
        <p class="max-w-md">{{ t("refused") }}</p>
        <ShadcnButton @click="emit('refresh')">{{ t("again") }}</ShadcnButton>
      </template>
      <template v-else-if="state.kind === 'notFound'">
        <p class="max-w-md">{{ t("notFound") }}</p>
        <ShadcnButton @click="emit('choose')">{{ t("chooseFolder") }}</ShadcnButton>
      </template>
      <template v-else>
        <p class="max-w-md">{{ t("empty") }}</p>
        <p class="max-w-md text-sm text-muted-foreground">{{ t("emptyHint") }}</p>
        <ShadcnButton @click="emit('choose')">{{ t("chooseFolder") }}</ShadcnButton>
      </template>
    </div>

    <ArcadeLeftOutFiles v-if="leftOut.length" :files="leftOut" />

    <ArcadeHintBar context="menu" :search="games.length > 0" :controls="games.length > 0" :back="query !== ''" :page="games.length > 0" />

    <ShadcnDialog v-model:open="letters">
      <ShadcnDialogContent :close-label="t('close')">
        <ShadcnDialogHeader>
          <ShadcnDialogTitle>{{ t("search") }}</ShadcnDialogTitle>
          <ShadcnDialogDescription>{{ t("found", { n: gameRows.length }, gameRows.length) }}</ShadcnDialogDescription>
        </ShadcnDialogHeader>
        <p class="min-h-6 text-center text-lg font-medium">{{ query }}</p>
        <UiLetterPad v-model="query" :space-label="t('space')" :delete-label="t('delete')" />
        <ArcadeHintBar context="menu" back />
      </ShadcnDialogContent>
    </ShadcnDialog>
  </div>
</template>

<i18n lang="yaml">
de:
  title: Arcade
  refresh: Neu einlesen
  folder: Ordner
  controls: Steuerung
  about: Über diese Erweiterung
  games: Spiele
  search: Spiel suchen
  found: "{n} Spiel | {n} Spiele"
  space: Leerzeichen
  delete: Löschen
  close: Schließen
  noMatch: Kein Spiel passt zur Suche.
  recent: Zuletzt gespielt
  all: Alle Spiele
  notWorking: läuft nicht richtig
  failed: Der Ordner konnte nicht gelesen werden
  again: Noch einmal
  welcome: Wähle den Ordner mit deinen Arcade-ROMs. Die Spiele liegen darin im Unterordner „arcade“ oder direkt im Ordner.
  ownFiles: Die ROM-Dateien bringst du selbst mit. Die Erweiterung enthält keine und lädt keine herunter.
  chooseFolder: Ordner wählen
  needsPermission: haex-vault fragt, ob die Erweiterung deinen ROM-Ordner lesen darf.
  allow: Ordner lesen
  refused: Das Lesen des Ordners wurde nicht erlaubt.
  notFound: Der Ordner ist nicht mehr da.
  empty: In diesem Ordner wurde kein Spiel erkannt.
  emptyHint: Erkannt werden ZIP-Dateien mit den Namen, die MAME 2003-Plus kennt.
en:
  title: Arcade
  refresh: Refresh
  folder: Folder
  controls: Controls
  about: About this extension
  games: Games
  search: Search games
  found: "{n} game | {n} games"
  space: Space
  delete: Delete
  close: Close
  noMatch: No game matches the search.
  recent: Played last
  all: All games
  notWorking: does not work properly
  failed: The folder could not be read
  again: Try again
  welcome: Choose the folder with your arcade ROMs. The games lie in its subfolder "arcade" or directly in it.
  ownFiles: You bring the ROM files yourself. The extension contains none and downloads none.
  chooseFolder: Choose folder
  needsPermission: haex-vault asks whether the extension may read your ROM folder.
  allow: Read folder
  refused: Reading the folder was not allowed.
  notFound: The folder is not there any more.
  empty: No game was recognised in this folder.
  emptyHint: Recognised are ZIP files with the names MAME 2003-Plus knows.
</i18n>
