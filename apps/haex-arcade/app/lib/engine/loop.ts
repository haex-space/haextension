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
  /** The frame of the last start or restart; the machine boots after it. */
  let bootedAt = 0;
  /** A state that waits for the end of the start-up notice; until then the game gets no input. */
  let waiting: { state: Uint8Array; done: (ok: boolean) => void } | null = null;
  const unmeasured = () => ({ since: null as number | null, frames: 0, fps: 0 });
  let measured = unmeasured();

  /** Also after a restart: the core first has to read its own files again, or it stores no more high scores. */
  const noticeOver = () => frames - bootedAt >= NOTICE_S * fps;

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
        const presses = input.nextFrame();
        if (!waiting) for (const press of presses) player.press(press);
        player.frame();
        frames++;
        sound.push(player.sound(), player.rate());
        if (waiting && noticeOver()) {
          const { state: saved, done } = waiting;
          waiting = null;
          const ok = player.restore(saved);
          // What was restored has booted long ago.
          if (ok) bootedAt = -Infinity;
          done(ok);
        }
      }
      if (due) host.draw(player.picture());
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
    /** Frames run since the start of the game. */
    frames: () => frames,
    /**
     * Whether a state taken now is one of the game and not of its start. Continued from a state of
     * the boot, the game would write its first high scores over the stored ones.
     */
    canSave: () => noticeOver() && !waiting && (state === "running" || state === "paused"),
    /** Whether a state waits for the end of the start-up notice. */
    waiting: () => waiting !== null,
    /** Loads a state with the next frame after the start-up notice. */
    restore(saved: Uint8Array, done: (ok: boolean) => void) {
      waiting = { state: saved, done };
    },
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
      waiting = null;
      bootedAt = frames;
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
