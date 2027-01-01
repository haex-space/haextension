import { readonly, ref } from "vue";

export type InputMode = "touch" | "pointer" | "keyboard" | "gamepad";

const mode = ref<InputMode>("keyboard");
let listening = false;

function startListening() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  if (window.matchMedia("(pointer: coarse)").matches) mode.value = "touch";

  // Capture phase, so the app's own listeners cannot hide the event from us.
  window.addEventListener("pointerdown", (event) => {
    mode.value = event.pointerType === "touch" ? "touch" : "pointer";
  }, true);
  window.addEventListener("keydown", (event) => {
    // A key an app made up, for a gamepad say, is not the keyboard being used.
    if (event.isTrusted) mode.value = "keyboard";
  }, true);
  // Only a real mouse leaves touch mode; touch input never reports pointerType "mouse". A mouse that
  // is moved leaves the gamepad too, but not the page moving under a mouse at rest.
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const moved = event.isTrusted && (event.movementX !== 0 || event.movementY !== 0);
    if (mode.value === "touch" || (mode.value === "gamepad" && moved)) mode.value = "pointer";
  }, true);
}

let beforeGamepad: InputMode = "keyboard";

/** A gamepad was used; remembers the mode to return to when it goes away. */
function gamepadUsed() {
  if (mode.value !== "gamepad") beforeGamepad = mode.value;
  mode.value = "gamepad";
}

function gamepadGone() {
  if (mode.value === "gamepad") mode.value = beforeGamepad;
}

/**
 * The input the person used last: an app can show what fits it, such as touch controls or key
 * hints. One shared state per page, because there is only one person in front of it.
 */
export function useInputMode() {
  startListening();
  return { mode: readonly(mode), gamepadUsed, gamepadGone };
}
