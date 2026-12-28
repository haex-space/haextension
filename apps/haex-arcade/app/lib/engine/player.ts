/** Typed access to one instance of the player (contracts/engine.md). */
import type { Press } from "../input";

/** The part of the Emscripten module the page uses. */
export interface PlayerModule {
  FS: { mkdirTree(path: string): void; writeFile(path: string, data: Uint8Array): void };
  HEAPU8: Uint8Array;
  HEAP16: Int16Array;
  ccall(name: string, returnType: "number" | "string" | null, argTypes: string[], args: unknown[]): unknown;
}

export function createPlayer(module: PlayerModule) {
  const number = (name: string) => module.ccall(name, "number", [], []) as number;
  const run = (name: string) => module.ccall(name, null, [], []);

  return {
    mkdir(path: string) {
      module.FS.mkdirTree(path);
    },
    /** Writes a file of the in-memory file system, with its folders. */
    write(path: string, data: Uint8Array) {
      module.FS.mkdirTree(path.slice(0, path.lastIndexOf("/")));
      module.FS.writeFile(path, data);
    },
    load: (path: string): boolean => module.ccall("player_load", "number", ["string"], [path]) === 1,
    message: () => module.ccall("player_message", "string", [], []) as string,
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
    reset: () => run("player_reset"),
    unload: () => run("player_unload"),
  };
}

export type Player = ReturnType<typeof createPlayer>;
