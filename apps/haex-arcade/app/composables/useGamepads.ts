/** Reads the gamepads for the game and for assigning a control; menus are operated by `useMenus`. */
import { connectedPadId } from "#haex-ui/lib/controller/names";
import { createGamepads, type PadRead } from "~/lib/gamepads";

/** Lives as long as the page, so the players keep their gamepads from the list to the game. */
const gamepads = createGamepads();

/** The gamepads as they are now, each as its person set it up. */
export function readGamepads(): PadRead[] {
  const settings = useSettingsStore();
  const connected = navigator.getGamepads?.() ?? [];
  for (const pad of connected) {
    if (pad && pad.mapping !== "standard") {
      settings.loadPadAsync(pad.id).catch((error: unknown) => console.error("[haex-arcade] The gamepad set-up cannot be read:", error));
    }
  }
  return gamepads.read(connected, (id) => settings.pads[id]);
}

/** The gamepad whose buttons are named to this player. */
export const padIdOf = (player: 0 | 1) => gamepads.idOf(player) ?? connectedPadId();

/** `read` also hears whether a control was pressed just now. */
export function useGamepads(read: (pads: PadRead[], pressed: boolean) => void) {
  let handle = 0;
  let held = new Set<string>();

  function poll() {
    handle = requestAnimationFrame(poll);
    // Nothing counts for a page that is hidden or not in front.
    if (document.hidden || !document.hasFocus()) return gamepads.suspend();
    const pads = readGamepads();
    const now = new Set(pads.flatMap((pad) => [...pad.controls].map((control) => `${pad.index}:${control}`)));
    const pressed = [...now].some((control) => !held.has(control));
    held = now;
    read(pads, pressed);
  }

  // At once, as no frame may run between leaving the page and coming back.
  const lost = () => (document.hidden || !document.hasFocus()) && gamepads.suspend();

  onMounted(() => {
    window.addEventListener("blur", gamepads.suspend);
    document.addEventListener("visibilitychange", lost);
    // What chose this screen does not act on it.
    gamepads.suspend();
    handle = requestAnimationFrame(poll);
  });
  onBeforeUnmount(() => {
    cancelAnimationFrame(handle);
    window.removeEventListener("blur", gamepads.suspend);
    document.removeEventListener("visibilitychange", lost);
  });

  return { suspend: gamepads.suspend };
}
