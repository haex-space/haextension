/**
 * Operates the page by gamepad and arrow keys. A gamepad control arrives as the key it stands for,
 * so whatever handles that key works for both; what nothing handles moves the focus, chooses or
 * scrolls. Inside an open dialog only.
 */
import { isTextField } from "#haex-ui/lib/screenKeyboard";
import { isCapturing } from "~/composables/useControlCapture";
import type { PadRead } from "~/lib/gamepads";
import { createPadKeys, nextElement, type Direction, type NavigationKey } from "~/lib/navigation";

const TAB = '[role="tab"][aria-selected="true"]';
// The selected tab stands for its list, which would hand the focus back to the tab it came from.
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), [role="slider"], [tabindex="0"]:not([role="tablist"])';
const DIRECTION: Partial<Record<string, Direction>> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
const SCROLL_PX = 48;

export interface NavigationOptions {
  /** Whether the screen is operated now; not while a game is played. */
  active?: () => boolean;
  /** The upper face button, outside of dialogs. */
  search?: () => void;
  /** The left face button, outside of dialogs. */
  controls?: () => void;
}

const dialog = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')].at(-1);

const focusables = () =>
  [...(dialog() ?? document.body).querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) => (element.matches(TAB) || (element.tabIndex >= 0 && !element.matches('[role="tab"]'))) && element.getClientRects().length,
  );

/** The focused element, if it is one that can be operated here. */
function focused(): HTMLElement | null {
  const element = document.activeElement as HTMLElement | null;
  return element && element !== document.body && (dialog() ?? document.body).contains(element) ? element : null;
}

function focus(element: HTMLElement | undefined) {
  element?.focus({ focusVisible: true } as FocusOptions);
  element?.scrollIntoView({ block: "nearest" });
}

/** A tab is as wide as its list, so one at the side is not passed over on the way up or down. */
const boxOf = (element: HTMLElement) => (element.closest('[role="tablist"]') ?? element).getBoundingClientRect();

function move(direction: Direction) {
  const from = focused();
  const all = focusables();
  if (!from) return focus(all.find((element) => element.hasAttribute("autofocus")) ?? all[0]);
  const others = all.filter((element) => element !== from);
  const next = nextElement(others.map(boxOf), boxOf(from), direction);
  if (next !== null) focus(others[next]);
}

/** Asks the style too: rounding makes a plain button a pixel higher than it is. */
const scrolls = (element: HTMLElement) =>
  element.scrollHeight > element.clientHeight && /auto|scroll/.test(getComputedStyle(element).overflowY);

/** A long text is read by scrolling it, which a made-up key press does not do by itself. */
function scroll(element: HTMLElement, key: string): boolean {
  const by = { ArrowUp: -SCROLL_PX, ArrowDown: SCROLL_PX, PageUp: -element.clientHeight, PageDown: element.clientHeight }[key];
  if (!by || element.matches('[role="listbox"]')) return false;
  const before = element.scrollTop;
  element.scrollTop += by;
  return element.scrollTop !== before;
}

export function useGamepadNavigation(options: NavigationOptions = {}) {
  const keys = createPadKeys();
  // While a control waits for its key, a press belongs to it.
  const active = () => !isCapturing() && (options.active?.() ?? true);

  function press(key: NavigationKey) {
    if (key === "Search" || key === "Controls") {
      if (!dialog()) options[key === "Search" ? "search" : "controls"]?.();
      return;
    }
    let target = focused();
    if (!target && !DIRECTION[key]) {
      // A frame that was never clicked refuses the focus a screen gives its first element, and a
      // click beside everything takes it away.
      focus(focusables().find((element) => element.hasAttribute("autofocus")));
      target = focused();
    }
    // A text field is for writing, whatever its owner does with Enter: this opens the on-screen keyboard.
    if (key === "Enter" && isTextField(target)) return target.click();
    const direction = DIRECTION[key];
    // A slider takes all four arrows; up and down must lead away from it.
    const leaves = (direction === "up" || direction === "down") && target?.getAttribute("role") === "slider";
    if (!leaves) {
      const event = new KeyboardEvent("keydown", { key, code: key, bubbles: true, cancelable: true });
      (target ?? dialog() ?? document.body).dispatchEvent(event);
      if (event.defaultPrevented) return;
    }
    if (target && scroll(target, key)) return;
    if (direction) move(direction);
    else if (key === "Enter") target?.click();
  }

  /** The arrow keys of the keyboard, where nothing else took them. */
  function onKeydown(event: KeyboardEvent) {
    const direction = DIRECTION[event.key];
    if (!event.isTrusted || event.defaultPrevented || !direction || !active()) return;
    const element = focused();
    // In a text field and a scrollable text the arrows keep their own meaning.
    if (element?.matches("input") && (direction === "left" || direction === "right")) return;
    if (element && scrolls(element) && (direction === "up" || direction === "down")) return;
    event.preventDefault();
    move(direction);
  }

  onMounted(() => window.addEventListener("keydown", onKeydown));
  onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));

  return (pads: PadRead[]) => {
    const due = keys.read(new Set(pads.flatMap((pad) => [...pad.controls])), performance.now());
    if (!active()) return;
    // A key can start the game; what was pressed with it is not for the menu any more.
    for (const key of due) {
      if (!active()) break;
      press(key);
      // What it opened is not in the page yet, so nothing else pressed with it may act.
      if (!DIRECTION[key]) break;
    }
  };
}
