import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { describe, expect, it } from 'vitest'

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/shadcn/collapsible'

function harness(initial: boolean) {
  const open = ref(initial)
  const wrapper = mount(
    defineComponent({
      setup: () => () =>
        h(Collapsible, { open: open.value, 'onUpdate:open': (value: boolean) => (open.value = value) }, () => [
          h(CollapsibleTrigger, null, () => 'Toggle'),
          h(CollapsibleContent, null, () => 'Body'),
        ]),
    }),
    { attachTo: document.body },
  )
  return { wrapper, open }
}

describe('ShadcnCollapsible', () => {
  it('shows the content while open and hides it while closed', async () => {
    const { wrapper, open } = harness(true)
    expect(wrapper.text()).toContain('Body')
    open.value = false
    await flushPromises()
    expect(wrapper.text()).not.toContain('Body')
  })

  it('toggles through v-model:open when the trigger is clicked', async () => {
    const { wrapper, open } = harness(true)
    await wrapper.get('button').trigger('click')
    expect(open.value).toBe(false)
    await wrapper.get('button').trigger('click')
    expect(open.value).toBe(true)
  })

  it('carries aria-expanded on the trigger', async () => {
    const { wrapper } = harness(true)
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true')
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('false')
  })

  it('has a native button as the trigger, which the browser operates with Enter and Space', () => {
    const { wrapper } = harness(false)
    const trigger = wrapper.get('[data-slot="collapsible-trigger"]')
    expect(trigger.element.tagName).toBe('BUTTON')
    expect(trigger.attributes('type')).toBe('button')
  })
})
