import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { describe, expect, it } from 'vitest'

import Input from '@/components/shadcn/input/Input.vue'

function harness(initial: string | number | null, modifiers?: Record<string, boolean>, attrs: Record<string, unknown> = {}) {
  const value = ref(initial)
  const placeholder = ref('')
  const wrapper = mount(defineComponent({
    setup: () => () => h(Input, {
      modelValue: value.value,
      placeholder: placeholder.value,
      ...attrs,
      'onUpdate:modelValue': (next: string | number | null) => (value.value = next),
      ...(modifiers ? { modelModifiers: modifiers } : {}),
    }),
  }), { attachTo: document.body })
  const input = wrapper.get('input').element as HTMLInputElement
  const type = async (text: string, event = 'input') => {
    input.value = text
    input.dispatchEvent(new Event(event))
    await flushPromises()
  }
  const rerender = async () => {
    placeholder.value += '.'
    await flushPromises()
  }
  return { value, input, type, rerender }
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

  for (const [text, number] of [['1.0', 1], ['-0', -0], ['1.', 1]] as const) {
    it(`.number keeps "${text}" in the field while it is being typed`, async () => {
      const { value, input, type } = harness(null, { number: true }, { type: 'text' })
      input.focus()
      await type(text)
      expect(input.value).toBe(text)
      expect(value.value === number).toBe(true)
    })
  }

  it('.trim keeps a trailing space over a re-render while the field has focus', async () => {
    const { input, type, rerender } = harness('', { trim: true })
    input.focus()
    await type('hello ')
    await rerender()
    expect(input.value).toBe('hello ')
  })

  it('.lazy keeps uncommitted text over a re-render', async () => {
    const { input, type, rerender } = harness('', { lazy: true })
    input.focus()
    await type('typed')
    await rerender()
    expect(input.value).toBe('typed')
  })
})
