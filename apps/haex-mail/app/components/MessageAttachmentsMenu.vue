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
      <!-- Separate menu items keep opening and saving independently reachable through the
           dropdown's keyboard navigation. -->
      <template v-for="att in attachments" :key="att.partIndex">
        <ShadcnDropdownMenuItem
          :disabled="busyPart !== null || busyAll"
          class="gap-2"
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
        </ShadcnDropdownMenuItem>
        <ShadcnDropdownMenuItem
          :disabled="busyPart !== null || busyAll"
          class="pl-8 text-muted-foreground"
          @select="emit('download', att)"
        >
          <Download class="size-4" />
          <span class="min-w-0 truncate">{{ t("saveAttachment", { filename: attachmentFileName(att) }) }}</span>
          <Loader2
            v-if="busyPart === att.partIndex"
            class="ml-auto size-4 shrink-0 animate-spin"
          />
        </ShadcnDropdownMenuItem>
      </template>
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
  saveAttachment: "Speichern: {filename}"
  downloadAll: Alle herunterladen
en:
  attachments: "Attachments ({count})"
  open: Open
  saveAttachment: "Save: {filename}"
  downloadAll: Download all
</i18n>
