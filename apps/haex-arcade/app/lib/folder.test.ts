import { describe, expect, it, vi } from "vitest";
import { readLibrary, type FolderAccess } from "./folder";

const refusal = new Error("refused");
const access = (rest: Partial<FolderAccess> = {}): FolderAccess => ({
  isAllowed: async () => true,
  exists: async () => true,
  readDir: async () => [],
  isRefusal: (error) => error === refusal,
  ...rest,
});

describe("readLibrary", () => {
  it("tells no folder, folder gone and permission refused apart", async () => {
    expect(await readLibrary(null, [], access(), false)).toEqual({ kind: "none" });
    expect(await readLibrary("/r", [], access({ exists: async () => false }), false)).toEqual({ kind: "notFound" });
    const refusing = access({ readDir: () => Promise.reject(refusal) });
    expect(await readLibrary("/r", [], refusing, true)).toEqual({ kind: "refused" });
  });

  it("touches the folder without a question only if that is already allowed", async () => {
    const exists = vi.fn(async () => true);
    const denied = access({ isAllowed: async () => false, exists });
    expect(await readLibrary("/r", [], denied, false)).toEqual({ kind: "needsPermission" });
    expect(exists).not.toHaveBeenCalled();
    expect((await readLibrary("/r", [], denied, true)).kind).toBe("ready");
  });

  it("passes on an error that is no refusal", async () => {
    const broken = access({ readDir: () => Promise.reject(new Error("disk")) });
    await expect(readLibrary("/r", [], broken, false)).rejects.toThrow("disk");
  });
});
