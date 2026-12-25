import { mount } from '@vue/test-utils'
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
  const type = (text: string, event = 'input') => {
    input.value = text
    input.dispatchEvent(new Event(event))
  }
  return { value, input, type }
}

describe('ShadcnInput', () => {
  it('passes the text on while typing without modifiers', () => {
    const { value, type } = harness('')
    type(' a ')
    expect(value.value).toBe(' a ')
  })

  it('.lazy waits for change', () => {
    const { value, type } = harness('', { lazy: true })
    type('abc')
    expect(value.value).toBe('')
    type('abc', 'change')
    expect(value.value).toBe('abc')
  })

  it('.number gives a number, and null for an emptied field', () => {
    const { value, type } = harness(null, { number: true })
    type('42')
    expect(value.value).toBe(42)
    type('')
    expect(value.value).toBeNull()
  })

  it('.trim cuts the spaces', () => {
    const { value, type } = harness('', { trim: true })
    type(' a ')
    expect(value.value).toBe('a')
  })
})
