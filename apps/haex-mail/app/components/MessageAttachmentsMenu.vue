<script setup lang="ts">
import { Download, Loader2, Paperclip } from "@lucide/vue";
import type { AttachmentJson } from "~/database/schemas";
import { attachmentFileName } from "~/lib/attachments";

/**
 * Header dropdown listing the attachments of the open message, one row each: a click on the name
 * saves the attachment and opens it through the host, the download icon next to it only saves it,
 * "download all" saves every attachment into one folder.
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
      <!-- One row per attachment: the name saves and opens it, the icon only saves it. Both are
           menu items, so each stays reachable through the dropdown's keyboard navigation. -->
      <div v-for="att in attachments" :key="att.partIndex" class="flex items-center gap-1">
        <ShadcnDropdownMenuItem
          :disabled="busyPart !== null || busyAll"
          class="min-w-0 flex-1 gap-2"
          :title="t('saveAndOpen', { filename: attachmentFileName(att) })"
          @select="emit('open', att)"
        >
          <span class="flex-1 min-w-0">
            <span class="block truncate font-medium">{{ attachmentFileName(att) }}</span>
            <span class="block text-xs text-muted-foreground">
              {{ Math.max(1, Math.round(att.size / 1024)) }} KB
            </span>
          </span>
          <Loader2
            v-if="busyPart === att.partIndex"
            class="size-4 shrink-0 animate-spin text-muted-foreground"
          />
        </ShadcnDropdownMenuItem>
        <ShadcnDropdownMenuItem
          :disabled="busyPart !== null || busyAll"
          class="shrink-0 justify-center px-2 text-muted-foreground"
          :title="t('saveAttachment', { filename: attachmentFileName(att) })"
          :aria-label="t('saveAttachment', { filename: attachmentFileName(att) })"
          @select="emit('download', att)"
        >
          <Download class="size-4" />
        </ShadcnDropdownMenuItem>
      </div>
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
  saveAndOpen: "Speichern und öffnen: {filename}"
  saveAttachment: "Speichern: {filename}"
  downloadAll: Alle herunterladen
en:
  attachments: "Attachments ({count})"
  saveAndOpen: "Save and open: {filename}"
  saveAttachment: "Save: {filename}"
  downloadAll: Download all
</i18n>
