<script setup lang="ts">
import { Download, Loader2, Paperclip } from "@lucide/vue";
import type { AttachmentJson } from "~/database/schemas";
import { attachmentFileName } from "~/lib/attachments";

/**
 * Header dropdown listing the attachments of the open message: a click opens one through the
 * host, the download icon saves it, "download all" saves every attachment into one folder.
 */
defineProps<{
  attachments: AttachmentJson[];
  busyPart: number | null;
  busyAll: boolean;
  /** False on Android and iOS, where the host has no folder dialog. */
  canDownloadAll: boolean;
}>();
const emit = defineEmits<{
  open: [att: AttachmentJson];
  download: [att: AttachmentJson];
  downloadAll: [];
}>();

const { t } = useI18n();
</script>

<template>
  <ShadcnDropdownMenu v-if="attachments.length > 0">
    <ShadcnDropdownMenuTrigger as-child>
      <UiButton
        variant="ghost"
        size="icon-lg"
        :icon="Paperclip"
        :tooltip="t('attachments', { count: attachments.length })"
        :aria-label="t('attachments', { count: attachments.length })"
        class="relative"
      >
        <span
          aria-hidden="true"
          class="absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground text-center"
        >
          {{ attachments.length }}
        </span>
      </UiButton>
    </ShadcnDropdownMenuTrigger>
    <ShadcnDropdownMenuContent align="end" class="w-80 max-w-[calc(100vw-2rem)]">
      <!-- Two clearly separated actions per row: the row itself opens the attachment in the
           host, the outlined button on the right saves it. The divider and the button label make
           that split visible at a glance instead of relying on a bare icon. -->
      <ShadcnDropdownMenuItem
        v-for="att in attachments"
        :key="att.partIndex"
        :disabled="busyPart !== null || busyAll"
        class="gap-2 pr-1.5"
        @select="emit('open', att)"
      >
        <span class="flex-1 min-w-0">
          <span class="block truncate font-medium">{{ attachmentFileName(att) }}</span>
          <span class="block text-xs text-muted-foreground">
            {{ Math.max(1, Math.round(att.size / 1024)) }} KB · {{ t("open") }}
          </span>
        </span>
        <Loader2
          v-if="busyPart === att.partIndex"
          class="size-4 shrink-0 animate-spin text-muted-foreground"
        />
        <template v-else>
          <span aria-hidden="true" class="h-6 w-px shrink-0 bg-border" />
          <!-- Intentionally mouse/touch only: reka-ui menu items are not tab-focusable, and the
               header menu is the only attachment surface now that the inline list below the body
               is gone. -->
          <button
            type="button"
            class="shrink-0 inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium shadow-xs transition-colors hover:bg-hover hover:text-hover-foreground"
            :aria-label="t('download')"
            :title="t('download')"
            @click.stop.prevent="emit('download', att)"
          >
            <Download class="size-3.5 text-current" />
            {{ t("save") }}
          </button>
        </template>
      </ShadcnDropdownMenuItem>
      <template v-if="canDownloadAll && attachments.length > 1">
        <ShadcnDropdownMenuSeparator />
        <ShadcnDropdownMenuItem :disabled="busyPart !== null || busyAll" @select="emit('downloadAll')">
          <Loader2 v-if="busyAll" class="h-4 w-4 mr-2 animate-spin" />
          <Download v-else class="h-4 w-4 mr-2" />
          {{ t("downloadAll") }}
        </ShadcnDropdownMenuItem>
      </template>
    </ShadcnDropdownMenuContent>
  </ShadcnDropdownMenu>
</template>

<i18n lang="yaml">
de:
  attachments: "Anhänge ({count})"
  open: Öffnen
  save: Speichern
  download: Anhang herunterladen
  downloadAll: Alle herunterladen
en:
  attachments: "Attachments ({count})"
  open: Open
  save: Save
  download: Download attachment
  downloadAll: Download all
</i18n>
