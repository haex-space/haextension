/** How many frames of the game are due when the page draws (research R-4). */

/** After a gap longer than this the game does not catch up. */
export const MAX_GAP_MS = 250;

export function createPacer(fps: number) {
  let last: number | null = null;
  let owed = 0;
  return {
    /** Frames to run at `now`, in milliseconds. */
    framesDue(now: number): number {
      if (last === null || now - last > MAX_GAP_MS) {
        last = now;
        owed = 0;
        return 1;
      }
      owed += ((now - last) * fps) / 1000;
      last = now;
      // Without the margin a rate equal to the screen's would now and then skip a frame.
      const frames = Math.floor(owed + 0.01);
      owed -= frames;
      return frames;
    },
  };
}
