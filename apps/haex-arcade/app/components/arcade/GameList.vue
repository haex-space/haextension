<script setup lang="ts">
import { useVirtualList } from "@vueuse/core";
import { FolderOpen, Info, RefreshCw } from "@lucide/vue";
import type { FolderState } from "~/lib/folder";
import type { Game } from "~/lib/library";

/** The games of the folder, and every state on the way there (FR-004, FR-005). */
const props = defineProps<{
  state: FolderState;
  loading: boolean;
  /** Why reading failed, if it did. */
  error: string | null;
  /** The game selected last, by name. */
  selected: string | null;
}>();

const emit = defineEmits<{
  choose: [];
  refresh: [];
  select: [name: string];
  play: [game: Game];
  about: [];
}>();

const { t } = useI18n();

const games = computed(() => (props.state.kind === "ready" ? props.state.library.games : []));
const index = computed(() => Math.max(0, games.value.findIndex((game) => game.name === props.selected)));

const ROW = 56;
const PAGE = 8;
const { list, containerProps, wrapperProps, scrollTo } = useVirtualList(games, { itemHeight: ROW, overscan: 8 });
const container = containerProps.ref;

/** Moves the selection and keeps it in view; the rows outside the view are not in the page. */
function move(by: number) {
  if (!games.value.length) return;
  const next = Math.min(games.value.length - 1, Math.max(0, index.value + by));
  emit("select", games.value[next]!.name);
  const view = container.value;
  if (!view) return;
  if (next * ROW < view.scrollTop) scrollTo(next);
  else if ((next + 1) * ROW > view.scrollTop + view.clientHeight) view.scrollTop = (next + 1) * ROW - view.clientHeight;
}

const KEYS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -PAGE, PageDown: PAGE };

function onKeydown(event: KeyboardEvent) {
  const by = KEYS[event.code];
  if (by !== undefined) {
    event.preventDefault();
    move(by);
  } else if (event.code === "Enter") {
    event.preventDefault();
    const game = games.value[index.value];
    if (game) emit("play", game);
  }
}

// Coming back from a game, the list shows it again and takes the keys.
watch(
  container,
  (view) => {
    if (!view) return;
    view.focus();
    scrollTo(index.value);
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
      <ShadcnButton variant="ghost" :aria-label="t('about')" :title="t('about')" @click="emit('about')">
        <Info />
      </ShadcnButton>
    </header>

    <ShadcnAlert v-if="error">
      <ShadcnAlertTitle>{{ t("failed") }}</ShadcnAlertTitle>
      <ShadcnAlertDescription>
        <p>{{ error }}</p>
        <ShadcnButton variant="secondary" @click="emit('refresh')">{{ t("again") }}</ShadcnButton>
      </ShadcnAlertDescription>
    </ShadcnAlert>

    <div v-if="state.kind === 'ready' && games.length" v-bind="containerProps" tabindex="0" role="listbox" :aria-label="t('games')" :aria-activedescendant="`game-${games[index]?.name}`" class="min-h-0 flex-1 rounded-lg border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" @keydown="onKeydown">
      <div v-bind="wrapperProps">
        <button
          v-for="{ data: game } in list"
          :id="`game-${game.name}`"
          :key="game.name"
          type="button"
          tabindex="-1"
          role="option"
          :aria-selected="game.name === games[index]?.name"
          class="flex h-14 w-full items-center gap-3 px-3 text-left hover:bg-hover aria-selected:bg-primary/10"
          @click="emit('select', game.name), emit('play', game)"
        >
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium">{{ game.title }}</span>
            <span class="block truncate text-xs text-muted-foreground">{{ [game.year, game.maker].filter(Boolean).join(" · ") }}</span>
          </span>
          <ShadcnBadge v-if="!game.working" variant="secondary">{{ t("notWorking") }}</ShadcnBadge>
        </button>
      </div>
    </div>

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
  </div>
</template>

<i18n lang="yaml">
de:
  title: Arcade
  refresh: Neu einlesen
  folder: Ordner
  about: Über diese Erweiterung
  games: Spiele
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
  about: About this extension
  games: Games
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
