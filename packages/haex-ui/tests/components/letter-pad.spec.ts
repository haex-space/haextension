import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

import LetterPad from '../../components/ui/letter-pad/index.vue'

function setup(modelValue = 'PA') {
  const wrapper = mount(LetterPad, {
    props: {
      modelValue,
      spaceLabel: 'Space',
      deleteLabel: 'Delete',
      'onUpdate:modelValue': (value: string) => wrapper.setProps({ modelValue: value }),
    },
    attachTo: document.body,
  })
  const key = (text: string) => wrapper.findAll('button').find((button) => button.text() === text)!
  const focused = () => (document.activeElement as HTMLElement).textContent!.trim()
  const move = async (...directions: ('up' | 'down' | 'left' | 'right')[]) => {
    for (const direction of directions) (wrapper.vm as unknown as { move: (to: string) => void }).move(direction)
    await nextTick()
  }
  return { wrapper, key, focused, move }
}

describe('UiLetterPad', () => {
  it('adds letters, digits and spaces and deletes the last character', async () => {
    const { wrapper, key } = setup()
    for (const text of ['C', '1', 'Space']) await key(text).trigger('click')
    expect(wrapper.props('modelValue')).toBe('PAC1 ')
    await key('Delete').trigger('click')
    expect(wrapper.props('modelValue')).toBe('PAC1')
  })

  it('has one tab stop, at the key moved to last', async () => {
    const { wrapper, move, focused } = setup()
    const stops = () => wrapper.findAll('button[tabindex="0"]').map((button) => button.text())
    expect(stops()).toEqual(['A'])
    await move('right', 'down')
    expect(focused()).toBe('K')
    expect(stops()).toEqual(['K'])
  })

  it('wraps at the edges', async () => {
    const { move, focused } = setup()
    await move('left')
    expect(focused()).toBe('I')
    await move('up')
    expect(focused()).toBe('Delete')
  })

  it('keeps the column across the two wide keys', async () => {
    const { move, focused } = setup()
    await move('right', 'up')
    expect(focused()).toBe('Space')
    await move('up')
    expect(focused()).toBe('2')
    await move('down', 'right')
    expect(focused()).toBe('Delete')
  })

  it('moves by the arrow keys and deletes by Backspace', async () => {
    const { wrapper, key, focused } = setup()
    await key('A').trigger('keydown', { key: 'ArrowRight' })
    expect(focused()).toBe('B')
    await key('B').trigger('keydown', { key: 'Backspace' })
    expect(wrapper.props('modelValue')).toBe('P')
  })

  it('leaves keys with a modifier alone', async () => {
    const { wrapper, key } = setup()
    await key('A').trigger('keydown', { key: 'Backspace', ctrlKey: true })
    await key('A').trigger('keydown', { key: 'ArrowLeft', altKey: true })
    expect(wrapper.props('modelValue')).toBe('PA')
  })

  it('goes on from a key that got the focus by other means', async () => {
    const { key, move, focused } = setup()
    await key('M').trigger('focus')
    await move('right')
    expect(focused()).toBe('N')
  })
})
