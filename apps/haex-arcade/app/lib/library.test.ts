import { describe, expect, it, vi } from "vitest";
import { buildLibrary, filesOfGame, findArcadeFolder, type Entry, type Game, type ReadDir } from "./library";

const file = (path: string): Entry => ({ name: path.split("/").pop()!, path, isFile: true, isDirectory: false });
const dir = (path: string): Entry => ({ name: path.split("/").pop()!, path, isFile: false, isDirectory: true });
const folders = (tree: Record<string, Entry[]>): ReadDir => async (path) => tree[path] ?? [];
const game = (name: string, rest: Partial<Game> = {}): Game => ({
  name, title: name, year: "1983", maker: "", working: true, needs: [], disks: [], samples: [], ...rest,
});

describe("findArcadeFolder", () => {
  it("takes the folder arcade below the chosen one and ignores other systems", async () => {
    const readDir = folders({ "/r": [dir("/r/snes"), dir("/r/Arcade")], "/r/Arcade": [file("/r/Arcade/a.zip")] });
    expect(await findArcadeFolder("/r", readDir)).toEqual({ path: "/r/Arcade", entries: [file("/r/Arcade/a.zip")] });
  });

  it("takes the chosen folder itself if it holds ZIP files, otherwise nothing", async () => {
    const readDir = folders({ "/r": [file("/r/A.ZIP")], "/s": [file("/s/readme.txt"), dir("/s/snes")] });
    expect((await findArcadeFolder("/r", readDir))?.path).toBe("/r");
    expect(await findArcadeFolder("/s", readDir)).toBeNull();
  });
});

describe("buildLibrary", () => {
  const table = [game("zoo", { title: "Zoo" }), game("mslug", { title: "Metal Slug", needs: [{ name: "neogeo", system: true }] })];

  it("matches names without regard to case, sorts by title and says why a file is left out", () => {
    const entries = ["ZOO.zip", "mslug.zip", "neogeo.zip", "other.zip", "notes.txt"].map((name) => file(`/r/${name}`));
    const library = buildLibrary(entries, table);
    expect(library.games.map((g) => g.name)).toEqual(["mslug", "zoo"]);
    expect(library.leftOut).toEqual([
      { name: "neogeo.zip", reason: "system" },
      { name: "other.zip", reason: "unknown" },
    ]);
  });
});

describe("filesOfGame", () => {
  const clone = game("jdreddb", {
    needs: [{ name: "jdredd" }, { name: "coh1000a", system: true }],
    disks: ["jdreddb"],
    samples: ["jdreddb", "shared"],
  });

  it("lists parent and system ZIPs, disk images of the parent's folder and optional samples", async () => {
    const entries = [file("/r/jdreddb.zip"), file("/r/JDREDD.zip"), dir("/r/jdredd"), dir("/r/samples")];
    const readDir = folders({ "/r/jdredd": [file("/r/jdredd/jdreddb.chd")], "/r/samples": [file("/r/samples/shared.zip")] });
    const files = await filesOfGame(clone, entries, readDir);
    expect(files.roms.map((entry) => entry.name)).toEqual(["jdreddb.zip", "JDREDD.zip"]);
    expect(files.missing).toEqual(["coh1000a.zip"]);
    expect(files.disks).toEqual([{ game: "jdredd", entry: file("/r/jdredd/jdreddb.chd") }]);
    expect(files.samples.map((entry) => entry.name)).toEqual(["shared.zip"]);
    expect(files.missingSamples).toEqual(["jdreddb.zip"]);
  });

  it("reads no folder for a game without disks and samples", async () => {
    const readDir: ReadDir = () => Promise.reject(new Error("not expected"));
    const files = await filesOfGame(game("zoo"), [file("/r/zoo.zip"), dir("/r/samples")], readDir);
    expect(files.roms).toHaveLength(1);
  });

  it("takes no folder for a disk image or a sample ZIP", async () => {
    const entries = [file("/r/jdreddb.zip"), dir("/r/jdreddb"), dir("/r/jdredd"), dir("/r/samples")];
    const readDir = folders({
      "/r/jdreddb": [dir("/r/jdreddb/jdreddb.chd")],
      "/r/jdredd": [file("/r/jdredd/jdreddb.chd")],
      "/r/samples": [dir("/r/samples/shared.zip")],
    });
    const files = await filesOfGame(clone, entries, readDir);
    expect(files.disks).toEqual([{ game: "jdredd", entry: file("/r/jdredd/jdreddb.chd") }]);
    expect(files.samples).toEqual([]);
    expect(files.missingSamples).toEqual(["jdreddb.zip", "shared.zip"]);
  });

  it("goes on without samples if their folder cannot be read", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const readDir: ReadDir = async (path) => {
      if (path === "/r/samples") throw new Error("denied");
      return [];
    };
    const files = await filesOfGame(clone, [file("/r/jdreddb.zip"), dir("/r/samples")], readDir);
    expect(files.roms).toHaveLength(1);
    expect(files.missingSamples).toEqual(["jdreddb.zip", "shared.zip"]);
  });
});
