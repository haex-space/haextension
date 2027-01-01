import { onScopeDispose, readonly, ref, watch } from 'vue'

import { createPadReader, type PadAction, type PadSnapshot } from '../lib/controller/pad'
import { controllerScheme } from '../lib/controller/scheme'
import { nearestInDirection, type Direction } from '../lib/controller/spatial'
import { isTextField, keyboardField } from '../lib/screenKeyboard'
import { useInputMode } from './useInputMode'

/**
 * Operating a page or a dialog by game controller, in haex-vault and in every extension alike: the
 * directions move the focus, the other buttons mean what the controller scheme says. An app registers
 * what can be operated; the dialogs, lists and the on-screen keyboard on top of it are found in the page.
 * While nothing registered is open, the controller is not read.
 */
export interface ControllerScope {
  /** An element of the dialog, which then is the one operated, or the page itself. */
  root: () => HTMLElement | null | undefined
  open: () => boolean
  /** Which question a dialog shows; a change starts over. */
  key?: () => unknown
  /** What Back does here. Without it, the focused element gets Escape. */
  back?: () => void
  /** The controllers, where the app reads them in a way of its own. */
  pads?: () => readonly (PadSnapshot | null)[]
  /** The arrow keys of the keyboard move the focus as well, where nothing else takes them. */
  arrowKeys?: boolean
}

const DIALOGS = '[role="dialog"], [role="alertdialog"]'
const LAYERS = `${DIALOGS}, [role="listbox"]`
const INITIAL = '[data-controller-initial]'
/** Moves through its own rows: it gets each move first, as the event `controller-move`. */
const VIRTUAL = '[data-controller-virtual]'
const CONTROLS =
  'button, a[href], input, textarea, select, [role="button"], [role="checkbox"], [role="switch"], ' +
  '[role="combobox"], [role="radio"], [role="option"], [role="slider"], [tabindex]:not([tabindex="-1"])'
/** A dialog's own autofocus runs after it mounted; ours comes after that. */
const FOCUS_AFTER_MS = 80
const SCROLL_PX = 80

const scopes = new Set<ControllerScope>()
const operating = ref(false)
/** Something registered is open and on the screen. */
export const controllerOperating = readonly(operating)

const { mode, gamepadUsed, gamepadGone } = useInputMode()
const active = () => mode.value === 'gamepad'

const newReader = () => createPadReader(performance.now(), () => controllerScheme.value)
let frameRequest: number | null = null
let reader = newReader()
let shown: { scope: ControllerScope; key: unknown; layer: HTMLElement; ownDoing: boolean } | null = null
let scheme = controllerScheme.value
let wasActive = false
let focusAt: number | null = null
/** A list or the keyboard, opened from here, is gone, and the focus is where it was before. */
let returned = false
/** The control focused last. A button that disables itself while it works loses the focus. */
let last: HTMLElement | null = null

/** The focus ring shows while the controller is used, and only where it operates something. */
function showMode(): void {
  document.documentElement.toggleAttribute('data-controller-mode', active() && operating.value)
}

function visible(element: Element): boolean {
  return element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
}

/** Whether `b` comes after `a` in the document, or in it: dialogs and lists are drawn on top. */
function after(a: Node, b: Node): boolean {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
}

/** The topmost registered scope that is on the screen, and the layer on top of it. */
function topmost() {
  let found: { scope: ControllerScope; own: HTMLElement } | null = null
  for (const scope of scopes) {
    if (!scope.open()) continue
    const root = scope.root()
    if (!root?.isConnected || !visible(root)) continue
    const own = root.closest<HTMLElement>(DIALOGS) ?? root
    if (!found || after(found.own, own)) found = { scope, own }
  }
  if (!found) return null
  let layer = found.own
  for (const other of document.querySelectorAll<HTMLElement>(LAYERS)) {
    // A list that is part of the page is no layer, only one that was opened.
    if (other.closest(VIRTUAL) === other) continue
    if (after(layer, other) && visible(other)) layer = other
  }
  return { ...found, layer }
}
type Top = NonNullable<ReturnType<typeof topmost>>

const usable = (el: HTMLElement) => !el.matches(':disabled, [aria-disabled="true"], [aria-hidden="true"]') && visible(el)

function controls(layer: HTMLElement): HTMLElement[] {
  return [...layer.querySelectorAll<HTMLElement>(CONTROLS)].filter((el) => {
    // A list that has the focus itself stands for its rows.
    const list = el.parentElement?.closest<HTMLElement>(VIRTUAL)
    // A row of tabs takes the focus only to hand it to its selected tab.
    return usable(el) && !el.matches('[role="tablist"]') && !(list && list.tabIndex >= 0)
  })
}

function focused(layer: HTMLElement): HTMLElement | null {
  const el = document.activeElement
  return el instanceof HTMLElement && el !== layer && el !== document.body && layer.contains(el) ? el : null
}

function focusOn(el: HTMLElement | null | undefined): void {
  el?.focus()
  el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function focusStart(layer: HTMLElement): void {
  focusOn(
    layer.querySelector<HTMLElement>(INITIAL) ??
      layer.querySelector<HTMLElement>('[autofocus]') ??
      layer.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ??
      controls(layer)[0],
  )
}

/** A drop-down or the on-screen keyboard: the person opened it, and it asks nothing. */
const isOwnDoing = (layer: HTMLElement) => layer.matches('[role="listbox"]') || layer.querySelector('[data-slot="screen-keyboard"]') !== null

/** What it shows is on its way, and the focused control went with what it showed before. */
const isLoading = (layer: HTMLElement) => !focused(layer) && layer.querySelector('[aria-busy="true"]') !== null

/** Keeps a focus that is there already, unless the layer names where to start. */
function settle(layer: HTMLElement): void {
  if (!isLoading(layer) && (layer.querySelector(INITIAL) || !focused(layer))) focusStart(layer)
}

/** A control that is busy gets the focus back once it can be used; one that is gone hands it on. */
function keepFocus(layer: HTMLElement): void {
  const now = focused(layer)
  if (now) last = now
  else if (isLoading(layer)) return
  else if (!last?.isConnected || !layer.contains(last)) focusStart(layer)
  else if (usable(last)) focusOn(last)
}

function scrolls(box: Element): boolean {
  return box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY)
}

/**
 * The closest box around `el` inside `layer` that has more content than it shows, else any such
 * box of the layer: a control in the footer has the long text beside it, not around it.
 */
function scroller(el: Element, layer: HTMLElement): HTMLElement | null {
  for (let at = el.parentElement; at && layer.contains(at); at = at.parentElement) if (scrolls(at)) return at
  return [...layer.querySelectorAll<HTMLElement>('*')].find(scrolls) ?? null
}

/** Whether the focused text itself went on by this much; at its end the move leads out of it. */
function scrolledText(el: HTMLElement, by: number): boolean {
  if (el.matches(VIRTUAL) || !scrolls(el)) return false
  const before = el.scrollTop
  el.scrollTop += by
  return el.scrollTop !== before
}

/** Offers the move to a list that moves by itself; `true` when the list took it. */
function movedInList(el: HTMLElement, action: PadAction): boolean {
  const list = el.closest(VIRTUAL)
  return Boolean(list) && !list!.dispatchEvent(new CustomEvent('controller-move', { detail: action, cancelable: true }))
}

const tabsOf = (el: HTMLElement) => (el.matches('[role="tab"]') ? el.closest('[role="tablist"]') : null)

function move(layer: HTMLElement, direction: Direction): void {
  const current = focused(layer) ?? (last && layer.contains(last) && visible(last) ? last : null)
  if (!current) return focusStart(layer)
  const vertical = direction === 'up' || direction === 'down'
  if (movedInList(current, direction)) return
  // A slider takes left and right; up and down lead away from it.
  if (!vertical && current.matches('[role="slider"]')) return key(current, direction === 'left' ? 'ArrowLeft' : 'ArrowRight')
  if (vertical && scrolledText(current, direction === 'up' ? -SCROLL_PX : SCROLL_PX)) return
  // Focusing a tab selects it, so from outside only the selected one is reached, and it stands for its whole row.
  const tabs = tabsOf(current)
  const inRow = (el: HTMLElement) => !vertical && tabs !== null && tabsOf(el) === tabs
  const boxOf = (el: HTMLElement) => (inRow(el) ? el : (tabsOf(el) ?? el)).getBoundingClientRect()
  const others = controls(layer).filter((el) => el !== current && (!tabsOf(el) || inRow(el) || el.ariaSelected === 'true' || el.getAttribute('aria-selected') === 'true'))
  const next = nearestInDirection(boxOf(current), others.map(boxOf), direction)
  if (next !== null) return focusOn(others[next])
  // Nothing to move to: a long text still has to be readable. A list keeps its selection in view itself.
  const text = vertical ? scroller(current, layer) : null
  if (text && !text.matches(VIRTUAL)) text.scrollBy({ top: direction === 'up' ? -SCROLL_PX : SCROLL_PX })
}

function page(layer: HTMLElement, action: 'pageUp' | 'pageDown'): void {
  const current = focused(layer)
  if (!current || movedInList(current, action)) return
  const sign = action === 'pageUp' ? -1 : 1
  if (scrolledText(current, sign * current.clientHeight)) return
  const box = scroller(current, layer)
  if (!box || movedInList(box, action)) return
  box.scrollBy({ top: box.clientHeight * 0.8 * sign })
  const { top, bottom } = box.getBoundingClientRect()
  focusOn(
    controls(box).find((el) => {
      const rect = el.getBoundingClientRect()
      return rect.top >= top && rect.bottom <= bottom
    }),
  )
}

function key(el: Element, name: 'Enter' | 'Escape' | 'ArrowLeft' | 'ArrowRight'): void {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name, bubbles: true, cancelable: true }))
}

function activate(layer: HTMLElement): void {
  const el = focused(layer)
  if (!el) return focusStart(layer)
  // Selects, their options and lists act on the key, not on a click.
  if (el.matches('[role="combobox"], [role="option"], [role="listbox"]')) return key(el, 'Enter')
  el.click()
  // A text field is for writing, and whoever holds a controller has no keys.
  if (isTextField(el)) keyboardField.value = el
}

function act(action: PadAction, { scope, own, layer }: Top): void {
  if (action === 'back') {
    if (layer === own && scope.back) scope.back()
    else key(focused(layer) ?? layer, 'Escape')
  } else if (isLoading(layer)) return
  else if (action === 'activate') activate(layer)
  else if (action === 'pageUp' || action === 'pageDown') page(layer, action)
  else move(layer, action)
}

/** One look at what is open and, if something is, at the controllers. */
function tick(): void {
  frameRequest = null
  if (![...scopes].some((scope) => scope.open())) {
    shown = null
    operating.value = false
    keyboardField.value = null
    showMode()
    return
  }
  frameRequest = requestAnimationFrame(tick)
  // The keyboard goes with its field.
  if (keyboardField.value?.isConnected === false) keyboardField.value = null
  const top = topmost()
  operating.value = top !== null
  showMode()
  if (!top) {
    shown = null
    return
  }
  const now = performance.now()
  // What is pressed for another window is not meant for this one.
  if (document.hidden || !document.hasFocus()) return reader.forget()
  // A button that means something else now was not pressed for that.
  if (scheme !== controllerScheme.value) reader.forget()
  scheme = controllerScheme.value
  const shownKey = top.scope.key?.()
  const isDialog = top.layer.matches(DIALOGS)
  if (shown?.scope !== top.scope || shown.key !== shownKey) {
    // What was typed for the last question is not for this one.
    if (shown) keyboardField.value = null
    // A page the person went to is no question that could come up under their thumb.
    reader.reset(isDialog ? now : -Infinity)
    focusAt = now + FOCUS_AFTER_MS
    returned = false
    last = null
    // A reused dialog keeps the focus of the last question's answer: leave it before a press can.
    if (active()) settle(top.layer)
  } else if (shown.layer !== top.layer) {
    returned = !(shown.layer.isConnected && visible(shown.layer)) && (shown.ownDoing || !isDialog)
    // A dialog on top locks anew, and so does the question below it: the press that answered the one
    // may come twice. Only what the person opened from here, and the page, do not.
    if (returned || top.layer.matches('[role="listbox"]')) reader.forget()
    else reader.reset(now)
    focusAt = now + FOCUS_AFTER_MS
    last = null
  }
  shown = { scope: top.scope, key: shownKey, layer: top.layer, ownDoing: isOwnDoing(top.layer) }

  // Mouse, touch or keyboard took over: a direction still held must not take it back.
  if (wasActive && !active()) reader.awaitRelease()
  const { actions, used } = reader.read(top.scope.pads?.() ?? navigator.getGamepads?.() ?? [], now)
  if (!active()) {
    wasActive = false
    if (!used) return
    // The first press, or a button held as this appeared: switch over and do nothing else.
    gamepadUsed()
    wasActive = true
    reader.blockHeld()
    settle(top.layer)
    return
  }
  wasActive = true
  if (focusAt !== null && now >= focusAt) {
    focusAt = null
    if (!returned || !focused(top.layer)) settle(top.layer)
  }
  if (focusAt === null) keepFocus(top.layer)
  // A move made before the delayed focus is not taken back by it.
  if (actions.length) focusAt = null
  for (const action of actions) act(action, top)
}

function start(): void {
  if (frameRequest !== null) return
  reader = newReader()
  shown = null
  frameRequest = requestAnimationFrame(tick)
}

const ARROWS: Record<string, Direction> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

function onKeydown(event: KeyboardEvent): void {
  const direction = ARROWS[event.key]
  if (!direction || !event.isTrusted || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
  const top = topmost()
  if (!top?.scope.arrowKeys) return
  const el = focused(top.layer)
  // In a text field the arrows keep their own meaning.
  if (el?.matches('textarea') || (el?.matches('input') && (direction === 'left' || direction === 'right'))) return
  event.preventDefault()
  move(top.layer, direction)
}

let listening = false
function listen(): void {
  if (listening) return
  listening = true
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('gamepaddisconnected', () => {
    if (![...(navigator.getGamepads?.() ?? [])].some(Boolean)) gamepadGone()
    showMode()
  })
  watch(mode, showMode, { flush: 'sync' })
}

export function useController(scope: ControllerScope): void {
  if (typeof window === 'undefined') return
  listen()
  scopes.add(scope)
  watch(scope.open, (open) => open && start(), { immediate: true })
  onScopeDispose(() => {
    scopes.delete(scope)
    start() // one more look, to switch off when this was the last one
  })
}
