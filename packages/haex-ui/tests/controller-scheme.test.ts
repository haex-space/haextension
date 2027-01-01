// The one controller scheme: what may be assigned, and what comes from outside.
import assert from 'node:assert/strict'
import { test } from 'node:test'

const scheme = await import(new URL('../lib/controller/scheme.ts', import.meta.url).href)
const { assignButton, bindHostScheme, controllerScheme, mayAssign, parseControllerScheme, DEFAULT_CONTROLLER_SCHEME: DEFAULT } = scheme
const { buttonName } = await import(new URL('../lib/controller/names.ts', import.meta.url).href)

test('a button in use changes places with the old one', () => {
  assert.deepEqual(assignButton(DEFAULT, 'confirm', 1), { ...DEFAULT, confirm: 1, back: 0 })
  assert.deepEqual(assignButton(DEFAULT, 'confirm', 2), { ...DEFAULT, confirm: 2 })
})

test('the menu, pressed with Select, may share its button', () => {
  assert.deepEqual(assignButton(DEFAULT, 'menu', 0), { ...DEFAULT, menu: 0 })
  assert.deepEqual(assignButton(DEFAULT, 'confirm', 3), { ...DEFAULT, confirm: 3 })
})

test('directions and Select are fixed, and the menu keeps off the other combinations', () => {
  for (const button of [8, 12, 13, 14, 15, 16]) assert.equal(mayAssign('confirm', button), false)
  for (const button of [4, 5, 9]) assert.equal(mayAssign('menu', button), false)
  assert.equal(mayAssign('confirm', 9), true)
})

test('what comes from outside never leaves an action without its own button', () => {
  for (const value of [null, 'x', [], {}, { confirm: 1 }, { confirm: 99 }, { confirm: '1' }]) {
    assert.deepEqual(parseControllerScheme(value), DEFAULT)
  }
  const swapped = { ...DEFAULT, confirm: 1, back: 0 }
  assert.deepEqual(parseControllerScheme(swapped), swapped)
})

test('follows the scheme on the window of an extension', () => {
  const host = new EventTarget() as EventTarget & { haexController?: unknown }
  bindHostScheme(host)
  assert.deepEqual(controllerScheme.value, DEFAULT)
  host.haexController = { scheme: { ...DEFAULT, confirm: 1, back: 0 } }
  host.dispatchEvent(new Event('haexcontrollerchange'))
  assert.equal(controllerScheme.value.confirm, 1)
})

test('buttons are named as the maker prints them', () => {
  assert.equal(buttonName(0, 'Xbox 360 Wireless Receiver'), 'A')
  assert.equal(buttonName(0, 'DualSense Wireless Controller'), '✕')
  assert.equal(buttonName(0, 'Nintendo Switch Pro Controller'), 'B')
  assert.equal(buttonName(1), 'B')
})
