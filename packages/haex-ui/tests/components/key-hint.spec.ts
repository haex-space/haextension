import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import KeyHint from '../../components/ui/key-hint/index.vue'

describe('UiKeyHint', () => {
  it('shows the symbol as a key with its meaning', () => {
    const wrapper = mount(KeyHint, { props: { symbol: 'A', label: 'Button 1' } })
    expect(wrapper.get('kbd').text()).toBe('A')
    expect(wrapper.text()).toContain('Button 1')
  })

  it('says the spoken name instead of a symbol a screen reader would not read as meant', () => {
    const key = mount(KeyHint, { props: { symbol: '↵', name: 'Enter', label: 'Choose' } }).get('kbd')
    expect(key.get('[aria-hidden="true"]').text()).toBe('↵')
    expect(key.get('.sr-only').text()).toBe('Enter')
  })

  it('is no control', () => {
    const wrapper = mount(KeyHint, { props: { symbol: 'A', label: 'Button 1' } })
    expect(wrapper.find('button, [tabindex]').exists()).toBe(false)
  })
})
