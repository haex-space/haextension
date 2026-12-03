import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { ref } from 'vue'

const { bindHostTokens } = await import(new URL('../lib/apply-host-tokens.ts', import.meta.url).href)

function stubElement() {
  const props = new Map<string, string>()
  return {
    props,
    style: {
      setProperty: (name: string, value: string) => void props.set(name, value),
      removeProperty: (name: string) => void props.delete(name),
    },
  }
}

describe('bindHostTokens (the wiring of the plugin)', () => {
  it('applies the context at once and follows every change of it', () => {
    const el = stubElement()
    const state = ref<{ context?: { tokens?: unknown } }>({ context: { tokens: { primary: 'red' } } })
    bindHostTokens({ state }, el)
    assert.deepEqual(Object.fromEntries(el.props), { '--primary': 'red' })

    state.value = { context: { tokens: { primary: 'green', secondary: 'blue' } } }
    assert.deepEqual(Object.fromEntries(el.props), { '--primary': 'green', '--secondary': 'blue' })

    state.value = { context: { tokens: { secondary: 'blue' } } }
    assert.deepEqual(Object.fromEntries(el.props), { '--secondary': 'blue' })

    state.value = { context: {} }
    assert.deepEqual(Object.fromEntries(el.props), {})
  })

  it('follows a change inside the same context object', () => {
    const el = stubElement()
    const state = ref<{ context: { tokens?: Record<string, string> } }>({ context: { tokens: { primary: 'red' } } })
    bindHostTokens({ state }, el)
    state.value.context.tokens = { primary: 'gold' }
    assert.deepEqual(Object.fromEntries(el.props), { '--primary': 'gold' })
  })

  it('does nothing and throws nothing without $haexVault, without state or without tokens', () => {
    for (const haexVault of [undefined, null, {}, { state: {} }, { state: ref(undefined) }, { state: ref({}) }]) {
      const el = stubElement()
      assert.doesNotThrow(() => bindHostTokens(haexVault, el))
      assert.equal(el.props.size, 0)
    }
  })
})
