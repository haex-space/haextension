import { toast } from "vue-sonner";
import type { AttachmentJson } from "~/database/schemas";
import { attachmentFileName, canSaveAllAttachments } from "~/lib/attachments";
import { normalizeContentId, referencedContentIds } from "~/lib/mailHtml";
import { getErrorMessage } from "~/lib/utils";

const INLINE_IMAGE_TYPE = /^image\/[\w.+-]+$/i;

/** Attachments of the open message: open via the host, save one or all. */
export const useMessageAttachments = () => {
  const mailStore = useMailStore();
  const haexVault = useHaexVaultStore();
  const uiStore = useUiStore();
  const { $i18n } = useNuxtApp();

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

  // Anzeige und Typ-Erkennung übernimmt der Host: er nimmt die Endung notfalls aus dem
  // MIME-Typ, zeigt Bilder, Text und PDFs und bietet `.pkpass` dem Wallet an.
  // partIndex currently being fetched (drives the per-row spinner).
  const busyPart = ref<number | null>(null);
  // "Save all" is running (one fetch per attachment, then one folder dialog).
  const busyAll = ref(false);

  const saveAttachmentAsync = async (att: AttachmentJson, b64: string) => {
    await haexVault.client.filesystem.saveFileAsync(base64ToBytes(b64), {
      defaultPath: attachmentFileName(att),
    });
  };

  const openAttachmentAsync = async (att: AttachmentJson) => {
    const row = currentRow.value;
    if (!row || busyPart.value !== null || busyAll.value) return;
    busyPart.value = att.partIndex;
    try {
      const b64 = await mailStore.fetchAttachmentBase64Async(row, att.partIndex);
      const { success } = await haexVault.client.filesystem.openFileAsync(
        base64ToBytes(b64),
        { fileName: attachmentFileName(att), mimeType: att.contentType },
      );
      if (!success) toast.error($i18n.t("mail.errors.openAttachmentFailed"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      busyPart.value = null;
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

  // All attachments of the open message into one folder, no archive. Fetched one after the other
  // so a message with many large parts does not hold them all in flight at once.
  const downloadAllAsync = async () => {
    const row = currentRow.value;
    const body = mailStore.messageBody;
    if (!row || !body || body.attachments.length === 0) return;
    if (busyPart.value !== null || busyAll.value) return;
    busyAll.value = true;
    try {
      const files: { fileName: string; data: Uint8Array }[] = [];
      for (const att of body.attachments) {
        const b64 = await mailStore.fetchAttachmentBase64Async(row, att.partIndex);
        files.push({ fileName: attachmentFileName(att), data: base64ToBytes(b64) });
      }
      const result = await haexVault.client.filesystem.saveFilesAsync(files);
      if (!result) return; // cancelled
      if (result.failed.length > 0) {
        toast.error($i18n.t("mail.errors.saveAttachmentsFailed", { count: result.failed.length }));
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
            console.warn("[haex-mail] failed to load inline image", err);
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
