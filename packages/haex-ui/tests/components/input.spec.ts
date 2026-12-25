import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { describe, expect, it } from 'vitest'

import Input from '@/components/shadcn/input/Input.vue'

function harness(initial: string | number | null, modifiers?: Record<string, boolean>) {
  const value = ref(initial)
  const wrapper = mount(defineComponent({
    setup: () => () => h(Input, {
      modelValue: value.value,
      'onUpdate:modelValue': (next: string | number | null) => (value.value = next),
      ...(modifiers ? { modelModifiers: modifiers } : {}),
    }),
  }))
  const input = wrapper.get('input').element as HTMLInputElement
  const type = async (text: string, event = 'input') => {
    input.value = text
    input.dispatchEvent(new Event(event))
    await flushPromises()
  }
  return { value, input, type }
}

describe('ShadcnInput', () => {
  it('passes the text on while typing without modifiers', async () => {
    const { value, type } = harness('')
    await type(' a ')
    expect(value.value).toBe(' a ')
  })

  it('.lazy waits for change', async () => {
    const { value, type } = harness('', { lazy: true })
    await type('abc')
    expect(value.value).toBe('')
    await type('abc', 'change')
    expect(value.value).toBe('abc')
  })

  it('.number gives a number, and null for an emptied field', async () => {
    const { value, type } = harness(null, { number: true })
    await type('42')
    expect(value.value).toBe(42)
    await type('')
    expect(value.value).toBeNull()
  })

  it('.trim cuts the spaces', async () => {
    const { value, type } = harness('', { trim: true })
    await type(' a ')
    expect(value.value).toBe('a')
  })
})
