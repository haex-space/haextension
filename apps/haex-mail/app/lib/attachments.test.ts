import { describe, expect, it } from "vitest";
import { attachmentFileName, canSaveAllAttachments } from "./attachments";

describe("canSaveAllAttachments", () => {
  it("is false where the host has no folder dialog (Android, iOS)", () => {
    expect(canSaveAllAttachments("android")).toBe(false);
    expect(canSaveAllAttachments("ios")).toBe(false);
  });
  it("is true on desktop platforms and while the platform is still unknown", () => {
    for (const platform of ["linux", "macos", "windows", undefined] as const) {
      expect(canSaveAllAttachments(platform)).toBe(true);
    }
  });
});

const part = (filename: string | undefined, partIndex = 3) => ({
  partIndex,
  filename,
  contentType: "application/pdf",
  size: 10,
  isInline: false,
});

describe("attachmentFileName", () => {
  it("uses the name of the part", () => {
    expect(attachmentFileName(part("Rechnung.pdf"))).toBe("Rechnung.pdf");
  });
  it("adds the extension for an unnamed attachment based on its content type", () => {
    expect(attachmentFileName(part(undefined))).toBe("attachment-3.pdf");
  });
  it("adds the extension to an explicit name that has no extension", () => {
    expect(attachmentFileName(part("Rechnung"))).toBe("Rechnung.pdf");
  });
  it("falls back to the part index for a part without a usable name", () => {
    expect(attachmentFileName(part("  "))).toBe("attachment-3.pdf");
  });
});
