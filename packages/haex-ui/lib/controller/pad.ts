// What the state of the controllers becomes while something is operated by them (haex-vault spec 131,
// contracts/controller.md). Pure: the state, the scheme and the time come in, actions come out.
import type { ControllerScheme } from './scheme'

export type PadSnapshot = {
  index: number
  mapping: string
  buttons: readonly { pressed: boolean }[]
  axes: readonly number[]
}

export type PadAction =
  'up' | 'down' | 'left' | 'right' | 'activate' | 'back' | 'pageUp' | 'pageDown'

/** A and B have no effect while a dialog has been visible for less than this. */
export const ANSWER_LOCK_MS = 500
const REPEAT_DELAY_MS = 400
const REPEAT_EVERY_MS = 120
const STICK = 0.5
/** The other way must lean this much further to take over, or a stick held slanted would jump to and fro. */
const STICK_LEAD = 0.15

const DIRECTIONS: ReadonlyArray<[number, PadAction]> = [
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
]
const REPEATING = new Set<PadAction>(['up', 'down', 'left', 'right', 'pageUp', 'pageDown'])
const ANSWERING = new Set<PadAction>(['activate', 'back'])

/** The axis the stick leans along most, or none while it is near its centre. `before` is the last answer. */
function leaning([x = 0, y = 0]: readonly number[], before: 0 | 1 | null): 0 | 1 | null {
  const lean = [Math.abs(x), Math.abs(y)] as const
  if (before !== null && lean[before] >= STICK && lean[before === 0 ? 1 : 0] < lean[before] + STICK_LEAD) return before
  if (Math.max(...lean) < STICK) return null
  return lean[0] > lean[1] ? 0 : 1
}

function downOf(pad: PadSnapshot, scheme: ControllerScheme, axis: 0 | 1 | null): Set<PadAction> {
  const down = new Set<PadAction>()
  const buttons: [number, PadAction][] = [
    [scheme.confirm, 'activate'],
    [scheme.back, 'back'],
    [scheme.pageUp, 'pageUp'],
    [scheme.pageDown, 'pageDown'],
    ...DIRECTIONS,
  ]
  for (const [index, action] of buttons)
    if (pad.buttons[index]?.pressed) down.add(action)
  // A slanted stick means the way it leans to most, not two at once.
  if (axis === 0) down.add(pad.axes[0]! < 0 ? 'left' : 'right')
  if (axis === 1) down.add(pad.axes[1]! < 0 ? 'up' : 'down')
  return down
}

/** `next` is when a held action repeats; `null` for one that does nothing until released. */
type Held = Map<PadAction, number | null>

export function createPadReader(openedAt: number, scheme: () => ControllerScheme) {
  let since = openedAt
  const pads = new Map<number, Held>()
  const sticks = new Map<number, 0 | 1 | null>()
  let muted = false

  return {
    /** A new question: what is down now does nothing, and A and B are locked for a moment after `openedAt`. */
    reset(openedAt: number): void {
      since = openedAt
      pads.clear()
      muted = false
    },

    /** What is down now does nothing until it is released; the lock stays as it is. */
    forget(): void {
      pads.clear()
    },

    /** What is down now does not count as `used`: only a press after all is released. */
    awaitRelease(): void {
      muted = true
    },

    /** Everything down now does nothing until it is released. */
    blockHeld(): void {
      for (const held of pads.values())
        for (const action of held.keys()) held.set(action, null)
    },

    /**
     * `used` tells that something is down, whether or not it does anything. `actions` end with the
     * first answer: it may bring up the next question, which nothing pressed now may answer.
     */
    read(
      snapshots: readonly (PadSnapshot | null)[],
      now: number,
    ): { actions: PadAction[]; used: boolean } {
      const actions: PadAction[] = []
      let used = false
      const present = new Set<number>()
      for (const pad of snapshots) {
        if (!pad || pad.mapping !== 'standard') continue
        present.add(pad.index)
        const axis = leaning(pad.axes, sticks.get(pad.index) ?? null)
        sticks.set(pad.index, axis)
        const down = downOf(pad, scheme(), axis)
        // Any button tells that the controller is used, also one the scheme gives nothing to do.
        if (down.size > 0 || pad.buttons.some((button) => button.pressed)) used = true
        const held = pads.get(pad.index)
        if (!held) {
          // First sight of this pad: what it holds began before.
          pads.set(pad.index, new Map([...down].map((a) => [a, null])))
          continue
        }
        for (const action of [...held.keys()])
          if (!down.has(action)) held.delete(action)
        for (const action of down) {
          const next = held.get(action)
          if (next === undefined) {
            const locked = ANSWERING.has(action) && now - since < ANSWER_LOCK_MS
            held.set(
              action,
              !locked && REPEATING.has(action) ? now + REPEAT_DELAY_MS : null,
            )
            if (!locked) actions.push(action)
          } else if (next !== null && now >= next) {
            held.set(action, now + REPEAT_EVERY_MS)
            actions.push(action)
          }
        }
      }
      for (const index of [...pads.keys()])
        if (!present.has(index)) pads.delete(index)
      if (muted) {
        muted = used
        used = false
      }
      const answer = actions.findIndex((action) => ANSWERING.has(action))
      return {
        actions: answer < 0 ? actions : actions.slice(0, answer + 1),
        used,
      }
    },
  }
}
