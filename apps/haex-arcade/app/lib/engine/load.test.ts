import { existsSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { createEngineLoader, putGameFiles, readFile, unpack, type Factory } from "./load";

const bytes = (text: string) => new Uint8Array(Buffer.from(text));
const entry = (path: string) => ({ name: path.split("/").pop()!, path, isFile: true, isDirectory: false });

describe("unpack", () => {
  it("unpacks gzip and leaves other bytes as they are", async () => {
    expect(await unpack(new Uint8Array(gzipSync("core")))).toEqual(bytes("core"));
    expect(await unpack(bytes("core"))).toEqual(bytes("core"));
  });
});

describe("readFile", () => {
  const streams = () => ({
    openStream: vi.fn(async () => ({ streamId: "7", url: "http://media/7" })),
    closeStream: vi.fn(async () => {}),
  });

  it("closes the stream after reading and after a failed read", async () => {
    const good = streams();
    expect(await readFile("/r/a.zip", good, async () => new Response("abc"))).toEqual(bytes("abc"));
    expect(good.closeStream).toHaveBeenCalledWith("7");

    const bad = streams();
    await expect(readFile("/r/a.zip", bad, async () => new Response("", { status: 404 }))).rejects.toThrow("404");
    expect(bad.closeStream).toHaveBeenCalledWith("7");
  });
});

describe("putGameFiles", () => {
  it("puts ROMs, disk images and samples where the core looks", async () => {
    const written: Record<string, string> = {};
    const player = { write: (path: string, data: Uint8Array) => (written[path] = Buffer.from(data).toString()) };
    const path = await putGameFiles(
      player as never,
      "zoo",
      { roms: [entry("/r/ZOO.zip")], missing: [], disks: [{ game: "zoo", entry: entry("/r/zoo/z.chd") }], samples: [entry("/r/samples/zoo.zip")], missingSamples: [] },
      async (source) => bytes(source),
    );
    expect(path).toBe("/roms/zoo.zip");
    expect(written).toEqual({
      "/roms/zoo.zip": "/r/ZOO.zip",
      "/roms/zoo/z.chd": "/r/zoo/z.chd",
      "/system/mame2003-plus/samples/zoo.zip": "/r/samples/zoo.zip",
    });
  });
});

// With the engine built by engine/build.sh; the workflow that runs these tests has none.
const out = new URL("../../../public/engine/", import.meta.url);
describe.skipIf(!existsSync(new URL("player.wasm.gz", out)))("createEngineLoader with the built engine", () => {
  it("compiles once, gives each game its own instance and reports a file that does not load", async () => {
    const wasm = vi.fn(async () => unpack(new Uint8Array(readFileSync(new URL("player.wasm.gz", out)))));
    const factory = async () => ((await import(/* @vite-ignore */ new URL("player.mjs", out).href)) as { default: Factory }).default;
    const instance = createEngineLoader(factory, wasm);
    const first = await instance();
    first.write("/roms/gridlee.zip", new Uint8Array(200).fill(7));
    expect(first.load("/roms/gridlee.zip")).toBe(false);
    expect(first.message()).toMatch(/corrupt|NOT FOUND/);
    expect((await instance()).message()).toBe("");
    expect(wasm).toHaveBeenCalledTimes(1);
  });
});
