import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import RoomCard from '../../components/ui/room-card/index.vue'

const card = (props: Record<string, unknown> = {}) =>
  mount(RoomCard, { props: { title: 'Kitchen', count: 3, ...props }, slots: { default: '<p>tiles</p>' }, attachTo: document.body })

describe('UiRoomCard', () => {
  it('shows the title and the number of entities in the header', () => {
    const wrapper = card()
    expect(wrapper.text()).toContain('Kitchen')
    expect(wrapper.get('[data-slot="room-card-count"]').text()).toBe('3')
  })

  it('is expanded by default and shows the slot', () => {
    const wrapper = card()
    expect(wrapper.text()).toContain('tiles')
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true')
  })

  it('collapses when the header is operated, and reports it through v-model:open', async () => {
    const wrapper = card()
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
  })

  it('follows v-model:open', async () => {
    const wrapper = card({ open: false })
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('false')
    expect(wrapper.text()).not.toContain('tiles')
    await wrapper.setProps({ open: true })
    await flushPromises()
    expect(wrapper.text()).toContain('tiles')
  })

  it('has a native button as the collapse control, so Enter and Space operate it', () => {
    const control = card().get('button')
    expect(control.element.tagName).toBe('BUTTON')
    expect(control.attributes('type')).toBe('button')
  })
})
