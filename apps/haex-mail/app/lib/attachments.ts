import type { ApplicationContext } from "@haex-space/vault-sdk";
import type { AttachmentJson } from "~/database/schemas";

/** The name an attachment is opened and saved under; the host adds an ending from its type. */
export const attachmentFileName = (att: AttachmentJson) =>
  att.filename?.trim() || `attachment-${att.partIndex}`;

/**
 * Whether "download all" is offered: it needs the host's folder dialog, which Android and iOS
 * lack. On those platforms the entry is left out, attachments are saved one at a time.
 */
export const canSaveAllAttachments = (
  platform: ApplicationContext["platform"],
) => platform !== "android" && platform !== "ios";
