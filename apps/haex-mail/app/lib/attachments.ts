import type { ApplicationContext } from "@haex-space/vault-sdk";
import type { AttachmentJson } from "~/database/schemas";

const MIME_TYPE_TO_EXTENSION: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/bmp": "bmp",
  "text/plain": "txt",
  "text/csv": "csv",
  "text/markdown": "md",
};

/** The name an attachment is opened and saved under. */
export const attachmentFileName = (att: AttachmentJson) => {
  const name = att.filename?.trim() || `attachment-${att.partIndex}`;
  if (name.includes(".")) return name;

  const mediaType = att.contentType.split(";", 1)[0]?.trim().toLowerCase();
  const extension = mediaType ? MIME_TYPE_TO_EXTENSION[mediaType] : undefined;
  return extension ? `${name}.${extension}` : name;
};

/**
 * Whether "download all" is offered: it needs the host's folder dialog, which Android and iOS
 * lack. On those platforms the entry is left out, attachments are saved one at a time.
 */
export const canSaveAllAttachments = (
  platform: ApplicationContext["platform"],
) => platform !== "android" && platform !== "ios";
