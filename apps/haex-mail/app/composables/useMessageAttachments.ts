import { toast } from "vue-sonner";
import type { AttachmentJson } from "~/database/schemas";
import { attachmentFileName, canSaveAllAttachments } from "~/lib/attachments";
import { normalizeContentId, referencedContentIds } from "~/lib/mailHtml";
import { getErrorMessage } from "~/lib/utils";

const INLINE_IMAGE_TYPE = /^image\/[\w.+-]+$/i;

/** Attachments of the open message: save and open one via the host, only save one, or save all. */
export const useMessageAttachments = () => {
  const mailStore = useMailStore();
  const haexVault = useHaexVaultStore();
  const uiStore = useUiStore();
  const { $i18n } = useNuxtApp();
  const reportFailure = useFailureToast();

  /** The list row backing the open message — needed to fetch bytes by uid. */
  const currentRow = computed(
    () =>
      mailStore.messageList.find((m) => m.id === mailStore.selectedMessageId) ??
      null,
  );

  const base64ToBytes = (b64: string) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  };

  // partIndex currently being fetched (drives the per-row spinner).
  const busyPart = ref<number | null>(null);
  // "Save all" is running (one fetch per attachment, then one folder dialog).
  const busyAll = ref(false);
  let openGeneration = 0;
  let openPending = false;
  let disposed = false;

  watch(() => mailStore.selectedMessageId, () => {
    openGeneration++;
    if (openPending) {
      openPending = false;
      busyPart.value = null;
    }
  });
  onBeforeUnmount(() => {
    disposed = true;
    openGeneration++;
    if (openPending) {
      openPending = false;
      busyPart.value = null;
    }
  });

  /** Saves through the host's dialog; `false` when the person cancelled it. */
  const saveAttachmentAsync = async (att: AttachmentJson, b64: string): Promise<boolean> => {
    const saved = await haexVault.client.filesystem.saveFileAsync(base64ToBytes(b64), {
      defaultPath: attachmentFileName(att),
    });
    if (saved && !saved.success) {
      toast.error($i18n.t("mail.errors.saveAttachmentsFailed", { count: 1 }));
    }
    return saved?.success ?? false;
  };

  // Saves the attachment, then shows it — a cancelled save dialog cancels the opening too. The
  // host picks the file ending from the MIME type if the name has none, shows images, text
  // and PDFs, and offers `.pkpass` files to the wallet.
  const openAttachmentAsync = async (att: AttachmentJson) => {
    const row = currentRow.value;
    if (!row || busyPart.value !== null || busyAll.value) return;
    const generation = ++openGeneration;
    openPending = true;
    busyPart.value = att.partIndex;
    try {
      const b64 = await mailStore.fetchAttachmentBase64Async(row, att.partIndex);
      if (
        disposed ||
        generation !== openGeneration ||
        currentRow.value?.id !== row.id
      ) return;

      // The save dialog waits for the person; they may have moved on to another message by now.
      if (!(await saveAttachmentAsync(att, b64))) return;
      if (
        disposed ||
        generation !== openGeneration ||
        currentRow.value?.id !== row.id
      ) return;

      const { success } = await haexVault.client.filesystem.openFileAsync(
        base64ToBytes(b64),
        { fileName: attachmentFileName(att), mimeType: att.contentType },
      );
      if (!success) toast.error($i18n.t("mail.errors.openAttachmentFailed"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      if (generation === openGeneration) {
        openPending = false;
        busyPart.value = null;
      }
    }
  };

  const downloadAttachmentAsync = async (att: AttachmentJson) => {
    const row = currentRow.value;
    if (!row || busyPart.value !== null || busyAll.value) return;
    busyPart.value = att.partIndex;
    try {
      const b64 = await mailStore.fetchAttachmentBase64Async(row, att.partIndex);
      await saveAttachmentAsync(att, b64);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      busyPart.value = null;
    }
  };

  // All attachments of the open message into one folder, no archive. Fetching one after the other
  // only avoids concurrent IMAP loads: all parts are still held in memory together (roughly 2-3x
  // the total size at peak, including the base64 encoding), which is accepted for now.
  const downloadAllAsync = async () => {
    const row = currentRow.value;
    const body = mailStore.messageBody;
    if (!row || !body || body.attachments.length === 0) return;
    if (busyPart.value !== null || busyAll.value) return;
    busyAll.value = true;
    try {
      const files: { fileName: string; data: Uint8Array }[] = [];
      let fetchFailures = 0;
      for (const att of body.attachments) {
        try {
          const b64 = await mailStore.fetchAttachmentBase64Async(row, att.partIndex);
          files.push({ fileName: attachmentFileName(att), data: base64ToBytes(b64) });
        } catch (err) {
          // The remaining parts are still saved; the failure is counted in the toast below.
          console.warn("[haex-mail] failed to fetch attachment", err);
          fetchFailures++;
        }
      }
      if (files.length === 0) {
        toast.error($i18n.t("mail.errors.saveAttachmentsFailed", { count: fetchFailures }));
        return;
      }
      const result = await haexVault.client.filesystem.saveFilesAsync(files);
      if (!result) return; // cancelled
      const failed = result.failed.length + fetchFailures;
      if (failed > 0) {
        toast.error($i18n.t("mail.errors.saveAttachmentsFailed", { count: failed }));
      } else {
        toast.success($i18n.t("mail.attachmentsSaved", { count: result.saved.length }));
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      busyAll.value = false;
    }
  };

  // `cid:` images of the open HTML body as data: URLs, keyed by content id.
  // They are parts of the message itself, fetched from the user's own server.
  const inlineImages = shallowRef<ReadonlyMap<string, string>>(new Map());
  watch(
    () => [mailStore.messageBody, uiStore.mailFormat] as const,
    async ([body, format]) => {
      inlineImages.value = new Map();
      const row = currentRow.value;
      if (!body?.bodyHtml || format !== "html" || !row) return;
      const wanted = referencedContentIds(body.bodyHtml);
      const parts = body.attachments.filter(
        (a) =>
          a.contentId &&
          wanted.has(normalizeContentId(a.contentId)) &&
          INLINE_IMAGE_TYPE.test(a.contentType),
      );
      if (parts.length === 0) return;
      const images = new Map<string, string>();
      await Promise.all(
        parts.map(async (a) => {
          try {
            const b64 = await mailStore.fetchAttachmentBase64Async(row, a.partIndex);
            images.set(normalizeContentId(a.contentId!), `data:${a.contentType};base64,${b64}`);
          } catch (err) {
            // The image stays broken; the rest of the body is unaffected.
            reportFailure("inlineImage", err);
          }
        }),
      );
      if (mailStore.messageBody !== body) return;
      inlineImages.value = images;
    },
    { immediate: true },
  );

  // The host has no folder dialog on Android and iOS: no "download all" there.
  const canDownloadAll = computed(() =>
    canSaveAllAttachments(uiStore.context?.platform),
  );

  return {
    busyPart,
    busyAll,
    canDownloadAll,
    inlineImages,
    openAttachmentAsync,
    downloadAttachmentAsync,
    downloadAllAsync,
  };
};
