import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import EntityTile from '../../components/ui/entity-tile/index.vue'

type EntityTileProps = InstanceType<typeof EntityTile>['$props']

const props: EntityTileProps = { name: 'Kitchen light', state: 'on', status: 'available', operable: true, on: true, stale: false }
const tile = (overrides: Partial<EntityTileProps> = {}) => mount(EntityTile, { props: { ...props, ...overrides } })

describe('UiEntityTile', () => {
  it('shows the name', () => {
    expect(tile().text()).toContain('Kitchen light')
  })

  it('offers a switch named after the entity when operable, checked as the entity is on', () => {
    const control = tile().get('[role="switch"]')
    expect(control.attributes('aria-label')).toBe('Kitchen light')
    expect(control.attributes('aria-checked')).toBe('true')
    expect(tile({ on: false }).get('[role="switch"]').attributes('aria-checked')).toBe('false')
  })

  it('emits toggle once when the switch is operated', async () => {
    const wrapper = tile()
    await wrapper.get('[role="switch"]').trigger('click')
    expect(wrapper.emitted('toggle')).toHaveLength(1)
  })

  it('emits toggle once when the text button is clicked', async () => {
    const wrapper = tile()
    await wrapper.get('[data-slot="entity-tile"] > button').trigger('click')
    expect(wrapper.emitted('toggle')).toHaveLength(1)
  })

  it('uses a native button for the operable text area', () => {
    const button = tile().get('[data-slot="entity-tile"] > button')
    expect(button.attributes('type')).toBe('button')
  })

  it('does not change what it shows by itself: the owner passes the confirmed state back', async () => {
    const wrapper = tile({ on: false })
    await wrapper.get('[role="switch"]').trigger('click')
    expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe('false')
  })

  it('offers no control and never emits toggle when not operable, and shows the state in a badge', async () => {
    const wrapper = tile({ operable: false, state: '7.5', on: false })
    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
    expect(wrapper.get('[data-slot="badge"]').text()).toBe('7.5')
    await wrapper.get('[data-slot="entity-tile"]').trigger('click')
    expect(wrapper.emitted('toggle')).toBeUndefined()
  })

  it('mutes an unavailable or unknown entity', () => {
    for (const status of ['unavailable', 'unknown'] as const) {
      const wrapper = tile({ status, operable: false, state: status })
      expect(wrapper.classes()).toContain('text-muted-foreground')
      expect(wrapper.attributes('data-status')).toBe(status)
    }
    expect(tile().classes()).not.toContain('text-muted-foreground')
  })

  it('shows an entity that is on with the primary colour', () => {
    expect(tile().classes().join(' ')).toMatch(/border-primary/)
    expect(tile({ operable: false }).classes().join(' ')).toMatch(/border-primary/)
    expect(tile({ on: false }).classes().join(' ')).not.toMatch(/border-primary/)
  })

  it('dims the tile when stale', () => {
    expect(tile({ stale: true }).classes().join(' ')).toMatch(/opacity-/)
    expect(tile({ stale: true }).attributes('data-stale')).toBe('true')
    expect(tile().classes().join(' ')).not.toMatch(/opacity-/)
  })
})
