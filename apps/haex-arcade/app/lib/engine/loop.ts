/** One running game: its states and its frame loop (data model, "States of a running game"). */
import { createPacer } from "./pace";
import type { Player } from "./player";
import type { Sound } from "./sound";
import type { createInput } from "../input";

export type RunState = "paused" | "running" | "ended" | "failed";
/** Why a game is paused; only a pause the page caused ends by itself (FR-017). */
export type PauseCause = "person" | "page";

export interface Host {
  draw(picture: ReturnType<Player["picture"]>): void;
  requestFrame(callback: (now: number) => void): number;
  cancelFrame(handle: number): void;
  /** `error` is why the engine failed. */
  changed(state: RunState, error?: unknown): void;
}

/** The core's copyright notice covers the picture for this long after a start. */
const NOTICE_S = 8;

export function createRun(player: Player, sound: Sound, input: ReturnType<typeof createInput>, host: Host) {
  const fps = player.fps();
  let pacer = createPacer(fps);
  let state: RunState = "paused";
  let cause: PauseCause | null = null;
  let handle: number | null = null;
  let frames = 0;
  const unmeasured = () => ({ since: null as number | null, frames: 0, fps: 0 });
  let measured = unmeasured();

  function become(next: RunState, error?: unknown) {
    state = next;
    host.changed(next, error);
  }

  function stopLoop() {
    if (handle !== null) host.cancelFrame(handle);
    handle = null;
    sound.silence();
    input.releaseAll();
  }

  /** A crash of the engine ends this game only. */
  function fail(error: unknown) {
    console.error("[haex-arcade] The engine stopped:", error);
    stopLoop();
    become("failed", error);
  }

  function step(now: number) {
    handle = null;
    if (state !== "running") return;
    try {
      const due = pacer.framesDue(now);
      for (let i = 0; i < due; i++) {
        for (const press of input.nextFrame()) player.press(press);
        player.frame();
        sound.push(player.sound(), player.rate());
      }
      if (due) host.draw(player.picture());
      frames += due;
      // The first drawing only marks where the measurement starts.
      if (measured.since === null) measured.since = now;
      else measured.frames += due;
      if (now - measured.since >= 1000) {
        measured = { since: now, frames: 0, fps: (measured.frames * 1000) / (now - measured.since) };
      }
    } catch (error) {
      return fail(error);
    }
    handle = host.requestFrame(step);
  }

  return {
    state: () => state,
    pauseCause: () => cause,
    /** Frames of the game per second, as measured; 0 in the first second. */
    fps: () => measured.fps,
    noticeOver: () => frames >= NOTICE_S * fps,
    start() {
      if (state !== "paused") return;
      cause = null;
      // The time of the pause is neither played nor measured.
      pacer = createPacer(fps);
      measured = unmeasured();
      become("running");
      handle = host.requestFrame(step);
    },
    pause(why: PauseCause) {
      // A pause of the person also holds a game the page had paused.
      if (state === "paused" && why === "person") cause = why;
      if (state !== "running") return;
      cause = why;
      stopLoop();
      become("paused");
    },
    /** The page is visible and focused again. */
    pageReturned() {
      if (cause === "page") this.start();
    },
    restart() {
      if (state === "ended" || state === "failed") return;
      try {
        player.reset();
      } catch (error) {
        fail(error);
      }
    },
    /** Unloads the game, so the core writes its own files. */
    end() {
      if (state === "ended" || state === "failed") return;
      stopLoop();
      try {
        player.unload();
      } catch (error) {
        return fail(error);
      }
      become("ended");
    },
  };
}

export type Run = ReturnType<typeof createRun>;
