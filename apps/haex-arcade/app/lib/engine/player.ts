/** Typed access to one instance of the player (contracts/engine.md). */
import type { Press } from "../input";

/** The part of the Emscripten module the page uses. */
export interface PlayerModule {
  FS: {
    mkdirTree(path: string): void;
    writeFile(path: string, data: Uint8Array): void;
    readFile(path: string): Uint8Array;
    analyzePath(path: string): { exists: boolean };
  };
  _malloc(size: number): number;
  _free(pointer: number): void;
  HEAPU8: Uint8Array;
  HEAP16: Int16Array;
  ccall(name: string, returnType: "number" | "string" | null, argTypes: string[], args: unknown[]): unknown;
}

export function createPlayer(module: PlayerModule) {
  const number = (name: string) => module.ccall(name, "number", [], []) as number;
  const run = (name: string) => module.ccall(name, null, [], []);

  /** Lends the core `size` bytes of its memory; `use` may move the memory, so views are made after it. */
  function lend<T>(size: number, use: (pointer: number) => T): T {
    const pointer = module._malloc(size);
    if (!pointer) throw new Error("The engine has no memory left.");
    try {
      return use(pointer);
    } finally {
      module._free(pointer);
    }
  }

  return {
    mkdir(path: string) {
      module.FS.mkdirTree(path);
    },
    /** Writes a file of the in-memory file system, with its folders. */
    write(path: string, data: Uint8Array) {
      module.FS.mkdirTree(path.slice(0, path.lastIndexOf("/")));
      module.FS.writeFile(path, data);
    },
    /** A copy of a file of the in-memory file system, or null if there is none. */
    read: (path: string): Uint8Array | null => (module.FS.analyzePath(path).exists ? module.FS.readFile(path) : null),
    load: (path: string): boolean => module.ccall("player_load", "number", ["string"], [path]) === 1,
    message: () => module.ccall("player_message", "string", [], []) as string,
    /** One line per control of the game: port, number and name, with tabs between. */
    controls: () => module.ccall("player_controls", "string", [], []) as string,
    fps: () => number("player_fps"),
    rate: () => number("player_rate"),
    aspect: () => number("player_aspect"),
    /** Quarter turns counter-clockwise. */
    rotation: () => number("player_rotation"),
    press({ player, id, down }: Press) {
      module.ccall("player_press", null, ["number", "number", "number"], [player, id, down ? 1 : 0]);
    },
    frame: () => run("player_frame"),
    /** The last picture, RGBA, valid until the next frame. */
    picture() {
      const width = number("player_width");
      const height = number("player_height");
      const start = number("player_pixels");
      return { width, height, pixels: module.HEAPU8.subarray(start, start + width * height * 4) };
    },
    /** The sound of the last frame, 16-bit stereo, valid until the next frame. */
    sound() {
      const start = number("player_audio") >> 1;
      return module.HEAP16.subarray(start, start + number("player_audio_frames") * 2);
    },
    /** Bytes of a saved state; 0 if the game has none. Known from the first frame on. */
    stateSize: () => number("player_state_size"),
    /** The state of this moment, or null if the core refuses. */
    save(): Uint8Array<ArrayBuffer> | null {
      const size = number("player_state_size");
      if (!size) return null;
      return lend(size, (pointer) =>
        module.ccall("player_save", "number", ["number", "number"], [pointer, size]) === 1 ? module.HEAPU8.slice(pointer, pointer + size) as Uint8Array<ArrayBuffer> : null,
      );
    },
    /** False if the state does not fit this game. */
    restore: (state: Uint8Array): boolean =>
      lend(state.length, (pointer) => {
        module.HEAPU8.set(state, pointer);
        return module.ccall("player_restore", "number", ["number", "number"], [pointer, state.length]) === 1;
      }),
    reset: () => run("player_reset"),
    unload: () => run("player_unload"),
  };
}

export type Player = ReturnType<typeof createPlayer>;
