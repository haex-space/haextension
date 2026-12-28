/** Brings the built engine and a game's files into memory (research R-3, R-8). */
import type { GameFiles } from "../library";
import { createPlayer, type Player, type PlayerModule } from "./player";

export type Factory = (options: Record<string, unknown>) => Promise<PlayerModule>;

export interface Streams {
  openStream(path: string): Promise<{ streamId: string; url: string }>;
  closeStream(streamId: string): Promise<void>;
}

const GZIP = [0x1f, 0x8b] as const;

/** The content of a gzip file, or the bytes as they are if the server already unpacked it. */
export async function unpack(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  if (bytes[0] !== GZIP[0] || bytes[1] !== GZIP[1]) return bytes;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function fetchBytes(url: string, fetcher: typeof fetch = fetch): Promise<Uint8Array<ArrayBuffer>> {
  const answer = await fetcher(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return new Uint8Array(await answer.arrayBuffer());
}

/** Reads a whole file through a stream, which is closed in every case. Nothing is written. */
export async function readFile(path: string, streams: Streams, fetcher: typeof fetch = fetch): Promise<Uint8Array> {
  const stream = await streams.openStream(path);
  try {
    return await fetchBytes(stream.url, fetcher);
  } finally {
    // A stream that already ended is no failure of the read.
    await streams.closeStream(stream.streamId).catch(() => {});
  }
}

/** Compiles the module once; every game gets an instance of its own. */
export function createEngineLoader(factory: () => Promise<Factory>, wasm: () => Promise<Uint8Array<ArrayBuffer>>) {
  let compiled: Promise<[Factory, WebAssembly.Module]> | null = null;

  return async function instance(): Promise<Player> {
    compiled ??= Promise.all([factory(), wasm().then((bytes) => WebAssembly.compile(bytes))]).catch((error) => {
      compiled = null;
      throw error;
    });
    const [create, module] = await compiled;
    let fail: (error: unknown) => void;
    const failed = new Promise<never>((_, reject) => (fail = reject));
    const created = create({
      print: () => {},
      printErr: () => {},
      instantiateWasm: (imports: WebAssembly.Imports, done: (i: WebAssembly.Instance, m: WebAssembly.Module) => void) => {
        WebAssembly.instantiate(module, imports).then((wasmInstance) => done(wasmInstance, module), fail);
        return {};
      },
    });
    const player = createPlayer(await Promise.race([created, failed]));
    for (const path of ["/roms", "/save", "/system"]) player.mkdir(path);
    return player;
  };
}

/** Puts the files of one game where the core looks for them; returns the path to load. */
export async function putGameFiles(player: Player, name: string, files: GameFiles, read: (path: string) => Promise<Uint8Array>) {
  const targets = [
    ...files.roms.map((entry) => [`/roms/${entry.name.toLowerCase()}`, entry.path]),
    ...files.disks.map(({ game, entry }) => [`/roms/${game}/${entry.name.toLowerCase()}`, entry.path]),
    ...files.samples.map((entry) => [`/system/mame2003-plus/samples/${entry.name.toLowerCase()}`, entry.path]),
  ];
  // One after the other: a game's files can be large, and each is held in memory while it is read.
  for (const [target, source] of targets) player.write(target!, await read(source!));
  return `/roms/${name}.zip`;
}
