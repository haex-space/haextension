// What a controller's state becomes while something is operated by it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { PadSnapshot } from '../lib/controller/pad.ts'

const { createPadReader: create } = await import(new URL('../lib/controller/pad.ts', import.meta.url).href)
const SCHEME = { confirm: 0, back: 1, pageUp: 4, pageDown: 5, menu: 1 }
const createPadReader = (openedAt: number, scheme = SCHEME) => create(openedAt, () => scheme)

const A = 0
const B = 1
const RB = 5
const DOWN = 13

function pad(
  down: number[] = [],
  extra: Partial<PadSnapshot> = {},
): PadSnapshot {
  return {
    index: 0,
    mapping: 'standard',
    buttons: Array.from({ length: 17 }, (_, i) => ({
      pressed: down.includes(i),
    })),
    axes: [0, 0, 0, 0],
    ...extra,
  }
}

/** A reader that has seen the pad at rest, with the dialog open long enough for A and B. */
function ready() {
  const reader = createPadReader(0)
  reader.read([pad()], 0)
  return reader
}

test('a press acts once, when it begins', () => {
  const reader = ready()
  assert.deepEqual(reader.read([pad([A])], 600).actions, ['activate'])
  assert.deepEqual(reader.read([pad([A])], 616).actions, [])
  assert.deepEqual(reader.read([pad()], 632).actions, [])
  assert.deepEqual(reader.read([pad([B])], 648).actions, ['back'])
})

test('what is down when the dialog appears does nothing until it is released', () => {
  const reader = createPadReader(0)
  const first = reader.read([pad([A, DOWN])], 0)
  assert.deepEqual(first, { actions: [], used: true })
  assert.deepEqual(reader.read([pad([A, DOWN])], 2000).actions, [])
  reader.read([pad()], 2016)
  assert.deepEqual(reader.read([pad([A])], 2032).actions, ['activate'])
})

test('a pad that appears later with a button down counts as down at open', () => {
  const reader = createPadReader(0)
  reader.read([], 0)
  assert.deepEqual(reader.read([pad([A])], 900).actions, [])
})

test('A and B do nothing in the first half second, also held beyond it', () => {
  const reader = ready()
  assert.deepEqual(reader.read([pad([A])], 499).actions, [])
  assert.deepEqual(reader.read([pad([A])], 900).actions, [])
  reader.read([pad()], 916)
  assert.deepEqual(reader.read([pad([A])], 932).actions, ['activate'])
})

test('the directions act at once', () => {
  assert.deepEqual(ready().read([pad([DOWN])], 1).actions, ['down'])
})

test('a reset, for the next question, locks and ignores anew', () => {
  const reader = ready()
  assert.deepEqual(reader.read([pad([A])], 600).actions, ['activate'])
  reader.reset(600)
  assert.deepEqual(reader.read([pad([A])], 616).actions, [])
  reader.read([pad()], 632)
  assert.deepEqual(reader.read([pad([A])], 700).actions, [])
  reader.read([pad()], 1100)
  assert.deepEqual(reader.read([pad([A])], 1116).actions, ['activate'])
})

test('a held direction repeats after 400 ms, then every 120 ms', () => {
  const reader = ready()
  const at = (now: number) => reader.read([pad([DOWN])], now).actions.length
  assert.deepEqual(
    [1000, 1399, 1400, 1519, 1520, 1640].map(at),
    [1, 0, 1, 0, 1, 1],
  )
})

test('the left stick counts as directions', () => {
  const reader = ready()
  const stick = (x: number, y: number) => pad([], { axes: [x, y, 0, 0] })
  assert.deepEqual(reader.read([stick(0, 0.4)], 10).actions, [])
  assert.deepEqual(reader.read([stick(0, 0.9)], 20).actions, ['down'])
  assert.deepEqual(reader.read([stick(-0.9, 0)], 30).actions, ['left'])
  assert.deepEqual(reader.read([stick(0.6, 0.8)], 40).actions, ['down'])
})

test('a stick held slanted keeps its direction until the other one leads clearly', () => {
  const reader = ready()
  const at = (x: number, y: number, now: number) => reader.read([pad([], { axes: [x, y, 0, 0] })], now).actions
  assert.deepEqual(at(0.7, 0.69, 10), ['right'])
  assert.deepEqual(at(0.69, 0.7, 26), [])
  assert.deepEqual(at(0.7, 0.69, 42), [])
  assert.deepEqual(at(0.6, 0.8, 58), ['down'])
  assert.deepEqual(at(0.7, 0.7, 74), [])
  assert.deepEqual(at(0.7, 0.3, 90), ['right'])
})

test('the shoulder buttons page', () => {
  assert.deepEqual(ready().read([pad([RB])], 10).actions, ['pageDown'])
})

test('a pad without the standard mapping is ignored', () => {
  const reader = createPadReader(0)
  const odd = pad([A], { mapping: '' })
  assert.deepEqual(reader.read([odd], 900), { actions: [], used: false })
})

test('two pads both operate', () => {
  const reader = createPadReader(0)
  const second = (down: number[]) => pad(down, { index: 1 })
  reader.read([pad(), second([])], 0)
  assert.deepEqual(reader.read([pad(), second([DOWN])], 10).actions, ['down'])
})

test('a vanished pad ends its presses without events', () => {
  const reader = ready()
  reader.read([pad([DOWN])], 1000)
  assert.deepEqual(reader.read([null], 2000), { actions: [], used: false })
  // Back again with the direction down: as on appearing, it does nothing.
  assert.deepEqual(reader.read([pad([DOWN])], 3000).actions, [])
})

test('blocking what is held keeps a first press from doing anything more', () => {
  const reader = ready()
  reader.read([pad([DOWN])], 1000)
  reader.blockHeld()
  assert.deepEqual(reader.read([pad([DOWN])], 2000).actions, [])
})

test('nothing follows an answer within one look', () => {
  const reader = createPadReader(0)
  const second = (down: number[]) => pad(down, { index: 1 })
  reader.read([pad(), second([])], 0)
  assert.deepEqual(reader.read([pad([A]), second([A])], 600).actions, [
    'activate',
  ])
  assert.deepEqual(reader.read([pad([A]), second([A])], 616).actions, [])
})

test('after other input a held direction counts only when pressed anew', () => {
  const reader = ready()
  reader.read([pad([DOWN])], 600)
  reader.awaitRelease()
  assert.equal(reader.read([pad([DOWN])], 616).used, false)
  assert.equal(reader.read([pad()], 632).used, false)
  assert.equal(reader.read([pad([DOWN])], 648).used, true)
})

test('the scheme decides what the buttons mean', () => {
  const reader = createPadReader(0, { ...SCHEME, confirm: 1, back: 0 })
  reader.read([pad()], 0)
  assert.deepEqual(reader.read([pad([A])], 600).actions, ['back'])
  assert.deepEqual(reader.read([pad([B])], 616).actions, ['activate'])
})

test('a button without a meaning only tells that the controller is used', () => {
  assert.deepEqual(ready().read([pad([2])], 600), { actions: [], used: true })
})

test('forgetting what is held keeps the lock', () => {
  const reader = ready()
  reader.forget()
  reader.read([pad()], 100)
  assert.deepEqual(reader.read([pad([A])], 400).actions, [])
})

test('back at something seen before, only what is still down does nothing', () => {
  const reader = ready()
  reader.read([pad([A])], 600)
  reader.forget()
  assert.deepEqual(reader.read([pad([A])], 616).actions, [])
  reader.read([pad()], 632)
  assert.deepEqual(reader.read([pad([A])], 648).actions, ['activate'])
})
