import { shallowRef } from 'vue'

/**
 * The one controller scheme: which button means what in every menu, list and dialog of haex-vault and
 * its extensions. The person sets it in haex-vault, which hands it to each extension. What the buttons
 * do inside a running game is the game's own matter.
 */
export type ControllerAction = 'confirm' | 'back' | 'pageUp' | 'pageDown' | 'menu'
/** Each action's button, by its number in the standard layout. `menu` opens the menu of a running game, with Select held. */
export type ControllerScheme = Record<ControllerAction, number>

export const CONTROLLER_ACTIONS: readonly ControllerAction[] = ['confirm', 'back', 'pageUp', 'pageDown', 'menu']
export const DEFAULT_CONTROLLER_SCHEME: Readonly<ControllerScheme> = { confirm: 0, back: 1, pageUp: 4, pageDown: 5, menu: 1 }

/** Face buttons, shoulder buttons and triggers, Start, the two sticks pressed. The direction pad and Select are fixed. */
const BUTTONS = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11]
/** With Select held these save, load and end the game. */
const TAKEN_WITH_SELECT = [4, 5, 9]

export function mayAssign(action: ControllerAction, button: number): boolean {
  return BUTTONS.includes(button) && !(action === 'menu' && TAKEN_WITH_SELECT.includes(button))
}

/** Gives the action the button. An action that had it gets the other's old one, so none is left without. */
export function assignButton(scheme: ControllerScheme, action: ControllerAction, button: number): ControllerScheme {
  const next = { ...scheme, [action]: button }
  // `menu` is pressed with Select, so it may share its button.
  const other = CONTROLLER_ACTIONS.find((one) => one !== action && one !== 'menu' && scheme[one] === button)
  if (action !== 'menu' && other) next[other] = scheme[action]
  return next
}

/** A scheme from outside (stored, or sent by the host). One that would leave an action without its own button counts as none. */
export function parseControllerScheme(value: unknown): ControllerScheme {
  const given = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const scheme = { ...DEFAULT_CONTROLLER_SCHEME }
  for (const action of CONTROLLER_ACTIONS) {
    const button = given[action]
    if (typeof button === 'number' && mayAssign(action, button)) scheme[action] = button
  }
  const { menu: _, ...alone } = scheme
  return new Set(Object.values(alone)).size === 4 ? scheme : { ...DEFAULT_CONTROLLER_SCHEME }
}

/** The scheme in effect on this page. */
export const controllerScheme = shallowRef<ControllerScheme>({ ...DEFAULT_CONTROLLER_SCHEME })

/** Follows the scheme haex-vault puts on an extension's window, now and on every change. */
export function bindHostScheme(host: Window): void {
  const take = () => {
    const sent = (host as { haexController?: { scheme?: unknown } }).haexController
    if (sent) controllerScheme.value = parseControllerScheme(sent.scheme)
  }
  host.addEventListener('haexcontrollerchange', take)
  take()
}
