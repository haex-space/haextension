import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

const { applyTokens } = await import(new URL('../lib/tokens.ts', import.meta.url).href)

/** An element with a `style` that records what is set on it, as `<html>` would. */
function stubElement(initial: Record<string, string> = {}) {
  const props = new Map(Object.entries(initial))
  return {
    props,
    style: {
      setProperty: (name: string, value: string) => void props.set(name, value),
      removeProperty: (name: string) => void props.delete(name),
    },
  }
}

const dump = (el: ReturnType<typeof stubElement>) => Object.fromEntries(el.props)

describe('applyTokens', () => {
  it('the first map sets the known, valid entries', () => {
    const el = stubElement()
    const applied = applyTokens(el, { primary: 'oklch(0.6 0.1 237)', '--hover': 'red' }, new Set())
    assert.deepEqual(dump(el), { '--primary': 'oklch(0.6 0.1 237)', '--hover': 'red' })
    assert.deepEqual([...applied].sort(), ['--hover', '--primary'])
  })

  it('a changed map updates entries and removes the names it set before and the map now lacks', () => {
    const el = stubElement()
    let applied = applyTokens(el, { primary: 'red', secondary: 'blue' }, new Set())
    applied = applyTokens(el, { primary: 'green', tertiary: 'gold' }, applied)
    assert.deepEqual(dump(el), { '--primary': 'green', '--tertiary': 'gold' })
    assert.deepEqual([...applied].sort(), ['--primary', '--tertiary'])
  })

  it('the same map twice is idempotent', () => {
    const el = stubElement()
    const map = { primary: 'red', muted: 'gray' }
    const once = applyTokens(el, map, new Set())
    const before = dump(el)
    const twice = applyTokens(el, map, once)
    assert.deepEqual(dump(el), before)
    assert.deepEqual([...twice].sort(), [...once].sort())
  })

  it('drops an unknown name, a non-string and an invalid colour, and applies the rest', () => {
    const el = stubElement()
    applyTokens(el, { primary: 'red', nope: 'red', secondary: 4, tertiary: 'not-a-colour', destructive: 'red' }, new Set())
    assert.deepEqual(dump(el), { '--primary': 'red' })
  })

  it('an empty map and null remove everything it set', () => {
    for (const empty of [{}, null, undefined]) {
      const el = stubElement()
      const applied = applyTokens(el, { primary: 'red', muted: 'gray' }, new Set())
      const after = applyTokens(el, empty, applied)
      assert.deepEqual(dump(el), {})
      assert.equal(after.size, 0)
    }
  })

  it('never removes a property it did not set', () => {
    const el = stubElement({ '--primary': 'hotpink', '--other': 'x' })
    const applied = applyTokens(el, { secondary: 'blue' }, new Set())
    applyTokens(el, {}, applied)
    assert.deepEqual(dump(el), { '--primary': 'hotpink', '--other': 'x' })
  })

  it('a map for the other colour scheme replaces the previous one completely', () => {
    const el = stubElement()
    const light = { primary: 'oklch(0.6 0.1 237)', background: 'white', card: 'white' }
    const dark = { primary: 'oklch(0.7 0.15 237)', background: 'black' }
    const applied = applyTokens(el, dark, applyTokens(el, light, new Set()))
    assert.deepEqual(dump(el), { '--primary': 'oklch(0.7 0.15 237)', '--background': 'black' })
    assert.deepEqual([...applied].sort(), ['--background', '--primary'])
  })
})
