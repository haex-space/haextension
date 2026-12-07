import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { Alert } from '@/components/shadcn/alert'

describe('ShadcnAlert', () => {
  it('is a status for the default variant', () => {
    const wrapper = mount(Alert, { slots: { default: 'Saved' } })
    expect(wrapper.attributes('role')).toBe('status')
    expect(wrapper.text()).toContain('Saved')
  })

  it('is an alert for the warning variant', () => {
    const wrapper = mount(Alert, { props: { variant: 'warning' }, slots: { default: 'Connection lost' } })
    expect(wrapper.attributes('role')).toBe('alert')
  })

  it('shows the title when given', () => {
    const wrapper = mount(Alert, { props: { title: 'Offline' }, slots: { default: 'Retrying' } })
    expect(wrapper.text()).toContain('Offline')
    expect(wrapper.text()).toContain('Retrying')
  })

  it('takes the warning variant from the warning token and uses no colour literal or palette class', () => {
    const wrapper = mount(Alert, { props: { variant: 'warning' } })
    const classes = wrapper.classes().join(' ')
    expect(classes).toMatch(/\bwarning\b/)
    expect(classes).not.toMatch(/#[0-9a-f]{3,8}\b|oklch\(|rgb\(|-(?:red|amber|yellow|orange)-\d/)
  })

  it('is not dismissible by itself', () => {
    const wrapper = mount(Alert, { slots: { default: 'x' } })
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
