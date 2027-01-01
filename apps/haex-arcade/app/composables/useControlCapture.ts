/** Waits for the key or gamepad control the person wants to assign. Meanwhile nothing else gets it. */
import type { PadRead } from "~/lib/gamepads";
import { isAssignable, keyOf, type Binding, type Device } from "~/lib/layout";
import { controlOf } from "~/lib/pad";

/** Ends the wait for someone who has only the other device at hand. */
const WAIT_MS = 8000;

/** One for the page, as the navigation of every screen has to rest. */
const device = ref<Device | null>(null);
export const isCapturing = () => device.value !== null;

function swallow(event: Event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

export function useControlCapture(captured: (binding: Binding) => void, refused: () => void) {
  const inputMode = useInputMode();
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** The key that ended the wait; until it is released, the page behind does not get it. */
  let held: string | null = null;

  function stop() {
    clearTimeout(timer);
    if (!device.value) return;
    device.value = null;
    // What was pressed last must not choose anything in the menu.
    gamepads.suspend();
  }

  function start(on: Device) {
    stop();
    device.value = on;
    gamepads.suspend();
    timer = setTimeout(stop, WAIT_MS);
  }

  function take(binding: Binding | null) {
    stop();
    if (binding) captured(binding);
    else refused();
  }

  const gamepads = useGamepads((pads: PadRead[], now) => {
    const pressed = pads.flatMap((pad) => [...pad.controls])[0];
    if (!device.value || !pressed) return;
    if (now) inputMode.gamepadUsed();
    if (device.value === "keys") return stop();
    const control = controlOf(pressed);
    take(isAssignable(control) ? control : null);
  });

  function onKeydown(event: KeyboardEvent) {
    if (!event.isTrusted) return;
    if (!event.repeat) held = null;
    if (!device.value && held !== event.code) return;
    swallow(event);
    // The press that started or ended the wait is still held.
    if (event.repeat) return;
    held = event.code;
    if (event.code === "Escape") stop();
    // A modifier alone and one held with another key are both refused.
    else if (device.value === "keys") take(event.ctrlKey || event.altKey || event.metaKey ? null : keyOf(event));
  }

  function onKeyup(event: KeyboardEvent) {
    if (held === null || held !== event.code) return;
    held = null;
    swallow(event);
  }

  onMounted(() => {
    window.addEventListener("keydown", onKeydown, true);
    window.addEventListener("keyup", onKeyup, true);
  });
  onBeforeUnmount(() => {
    window.removeEventListener("keydown", onKeydown, true);
    window.removeEventListener("keyup", onKeyup, true);
    stop();
  });

  return { start, stop, capturing: computed(isCapturing) };
}
