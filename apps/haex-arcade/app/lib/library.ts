/** Which games a folder holds (specs/029-haex-arcade, FR-001 to FR-005, research R-6, R-8). */

/** The only system for now (FR-002); part of the id of everything stored. */
export const SYSTEM = "arcade";

/** A game of the core's table (`games.json.gz`). */
export interface Game {
  name: string;
  title: string;
  year: string;
  maker: string;
  working: boolean;
  /** ZIPs of the parent and system a game can read from. */
  needs: { name: string; system?: boolean }[];
  disks: string[];
  /** Sample ZIPs it can use; optional. */
  samples: string[];
}

export interface Entry {
  name: string;
  path: string;
  isFile: boolean;
  isDirectory: boolean;
}

export type ReadDir = (path: string) => Promise<Entry[]>;

export interface LeftOut {
  name: string;
  reason: "unknown" | "system";
}

export interface Library {
  games: Game[];
  leftOut: LeftOut[];
}

const ZIP = /\.zip$/i;

const isZip = (entry: Entry) => entry.isFile && ZIP.test(entry.name);
const zipName = (entry: Entry) => entry.name.replace(ZIP, "").toLowerCase();
const byName = (entries: Entry[], name: string) => entries.find((entry) => entry.name.toLowerCase() === name.toLowerCase());

/**
 * The folder with the arcade games: `arcade` below the chosen one, otherwise the chosen folder
 * itself if it holds ZIP files. Folders of other systems are not looked at.
 */
export async function findArcadeFolder(chosen: string, readDir: ReadDir): Promise<{ path: string; entries: Entry[] } | null> {
  const entries = await readDir(chosen);
  const below = entries.find((entry) => entry.isDirectory && entry.name.toLowerCase() === SYSTEM);
  if (below) return { path: below.path, entries: await readDir(below.path) };
  return entries.some(isZip) ? { path: chosen, entries } : null;
}

export function buildLibrary(entries: Entry[], table: Game[]): Library {
  const known = new Map(table.map((game) => [game.name, game]));
  const systems = new Set(table.flatMap((game) => game.needs.filter((need) => need.system).map((need) => need.name)));
  const found = new Map<string, Game>();
  const leftOut: LeftOut[] = [];
  for (const entry of entries.filter(isZip)) {
    const name = zipName(entry);
    const game = known.get(name);
    if (game) found.set(name, game);
    else leftOut.push({ name: entry.name, reason: systems.has(name) ? "system" : "unknown" });
  }
  return { games: [...found.values()].sort((a, b) => a.title.localeCompare(b.title)), leftOut };
}

export interface GameFiles {
  /** The game's ZIP and those of its parent and system that are there. */
  roms: Entry[];
  /** Names of the parent and system ZIPs that are not there. */
  missing: string[];
  disks: { game: string; entry: Entry }[];
  samples: Entry[];
  missingSamples: string[];
}

/** The files to hand to the engine for one game. */
export async function filesOfGame(game: Game, entries: Entry[], readDir: ReadDir): Promise<GameFiles> {
  const files: GameFiles = { roms: [], missing: [], disks: [], samples: [], missingSamples: [] };
  const names = [game.name, ...game.needs.map((need) => need.name)];
  for (const name of names) {
    const entry = byName(entries, `${name}.zip`);
    if (entry?.isFile) files.roms.push(entry);
    else files.missing.push(`${name}.zip`);
  }

  const contentOf = async (folder: string) => {
    const entry = byName(entries, folder);
    return entry?.isDirectory ? readDir(entry.path) : [];
  };
  // A clone's disk image can lie in its parent's folder.
  const diskFolders = game.disks.length ? await Promise.all(names.map(async (name) => ({ name, entries: await contentOf(name) }))) : [];
  for (const disk of game.disks) {
    for (const folder of diskFolders) {
      const entry = byName(folder.entries, `${disk}.chd`);
      if (!entry?.isFile) continue;
      files.disks.push({ game: folder.name, entry });
      break;
    }
  }

  // Samples are optional: a folder that cannot be read does not stop the game.
  const unreadable = (error: unknown): Entry[] => {
    console.warn("[haex-arcade] The samples cannot be read:", error);
    return [];
  };
  const samples = game.samples.length ? await contentOf("samples").catch(unreadable) : [];
  for (const name of game.samples) {
    const entry = byName(samples, `${name}.zip`);
    if (entry?.isFile) files.samples.push(entry);
    else files.missingSamples.push(`${name}.zip`);
  }
  return files;
}
