/** Reading the chosen folder, with the states the list has to tell apart (FR-001, FR-004). */
import { buildLibrary, findArcadeFolder, type Entry, type Game, type Library, type ReadDir } from "./library";

export type FolderState =
  | { kind: "none" }
  /** haex-vault would ask: the person has to act first. */
  | { kind: "needsPermission" }
  | { kind: "refused" }
  | { kind: "notFound" }
  | { kind: "ready"; path: string; entries: Entry[]; library: Library };

export interface FolderAccess {
  /** Whether reading is allowed, without asking the person. */
  isAllowed(path: string): Promise<boolean>;
  exists(path: string): Promise<boolean>;
  readDir: ReadDir;
  isRefusal(error: unknown): boolean;
}

/** `asked` is true when the person acted, so haex-vault may show its question. */
export async function readLibrary(folder: string | null, table: Game[], access: FolderAccess, asked: boolean): Promise<FolderState> {
  if (!folder) return { kind: "none" };
  if (!asked && !(await access.isAllowed(folder))) return { kind: "needsPermission" };
  try {
    if (!(await access.exists(folder))) return { kind: "notFound" };
    const found = await findArcadeFolder(folder, access.readDir);
    const entries = found?.entries ?? [];
    return { kind: "ready", path: found?.path ?? folder, entries, library: buildLibrary(entries, table) };
  } catch (error) {
    if (access.isRefusal(error)) return { kind: "refused" };
    throw error;
  }
}
