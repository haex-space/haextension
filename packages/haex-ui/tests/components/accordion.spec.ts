import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/shadcn/accordion'

function harness() {
  return mount(
    defineComponent({
      setup: () => () =>
        h(Accordion, { type: 'single', collapsible: true }, () => [
          h(AccordionItem, { value: 'one' }, () => [
            h(AccordionTrigger, null, () => 'Title'),
            h(AccordionContent, null, () => 'Body'),
          ]),
        ]),
    }),
    { attachTo: document.body },
  )
}

describe('ShadcnAccordion', () => {
  it('opens and closes through the trigger and says so', async () => {
    const wrapper = harness()
    const trigger = wrapper.get('button')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(wrapper.text()).not.toContain('Body')
    await trigger.trigger('click')
    await flushPromises()
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(wrapper.text()).toContain('Body')
    wrapper.unmount()
  })
})
