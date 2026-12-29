/** Polls the gamepads while a screen is open. One screen at a time reads them. */
import { createGamepads, type PadRead } from "~/lib/gamepads";

/** Lives as long as the page, so the players keep their gamepads from the list to the game. */
const gamepads = createGamepads();

export function useGamepads(read: (pads: PadRead[]) => void) {
  const inputMode = useInputMode();
  const settings = useSettingsStore();
  let handle = 0;
  let held = 0;

  function poll() {
    handle = requestAnimationFrame(poll);
    // Nothing counts for a page that is hidden or not in front.
    if (document.hidden || !document.hasFocus()) return gamepads.suspend();
    const connected = navigator.getGamepads?.() ?? [];
    for (const pad of connected) {
      if (pad && pad.mapping !== "standard") {
        settings.loadPadAsync(pad.id).catch((error: unknown) => console.error("[haex-arcade] The gamepad set-up cannot be read:", error));
      }
    }
    const pads = gamepads.read(connected, (id) => settings.pads[id]);
    const now = pads.reduce((count, pad) => count + pad.controls.size, 0);
    if (now > held) inputMode.gamepadUsed();
    if (!pads.length) inputMode.gamepadGone();
    held = now;
    read(pads);
  }

  onMounted(() => {
    // What chose this screen does not act on it.
    gamepads.suspend();
    handle = requestAnimationFrame(poll);
  });
  onBeforeUnmount(() => cancelAnimationFrame(handle));

  return { suspend: gamepads.suspend };
}
