import { mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'

import { Slider } from '@/components/shadcn/slider'

// reka-ui measures the thumb with ResizeObserver, which jsdom does not provide.
beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
})

describe('ShadcnSlider', () => {
  it('puts id, aria and data attributes on the thumb, not on the root', () => {
    const wrapper = mount(Slider, {
      props: { modelValue: [40], min: 0, max: 100 },
      attrs: { 'id': 'volume', 'aria-label': 'Volume', 'aria-valuetext': '40 percent', 'data-testid': 'volume-slider' },
    })
    const thumb = wrapper.get('[role="slider"]')
    expect(thumb.attributes('id')).toBe('volume')
    expect(thumb.attributes('aria-label')).toBe('Volume')
    expect(thumb.attributes('aria-valuetext')).toBe('40 percent')
    expect(thumb.attributes('data-testid')).toBe('volume-slider')
    expect(wrapper.attributes('id')).toBeUndefined()
    expect(wrapper.attributes('aria-label')).toBeUndefined()
  })

  it('keeps class and style on the root', () => {
    const wrapper = mount(Slider, {
      props: { modelValue: [40], class: 'w-40' },
      attrs: { style: 'margin: 4px' },
    })
    expect(wrapper.attributes('data-slot')).toBe('slider')
    expect(wrapper.classes()).toContain('w-40')
    expect(wrapper.attributes('style')).toContain('margin: 4px')
    expect(wrapper.get('[role="slider"]').attributes('style') ?? '').not.toContain('margin')
  })

  it('lets a label point at the thumb by for and by aria-labelledby', () => {
    const Form = defineComponent({
      components: { Slider },
      template:
        '<div><label id="cpu-label" for="cpu">CPU share</label>'
        + '<Slider id="cpu" aria-labelledby="cpu-label" :model-value="[25]" /></div>',
    })
    const wrapper = mount(Form, { attachTo: document.body })
    const thumb = wrapper.get('[role="slider"]').element
    const label = wrapper.get('label').element as HTMLLabelElement
    expect(document.getElementById(label.htmlFor)).toBe(thumb)
    expect(thumb.getAttribute('aria-labelledby')).toBe(label.id)
    wrapper.unmount()
  })

  it('gives the id to the first thumb only when there are several', () => {
    const wrapper = mount(Slider, { props: { modelValue: [10, 90] }, attrs: { id: 'range' } })
    const thumbs = wrapper.findAll('[role="slider"]')
    expect(thumbs).toHaveLength(2)
    expect(thumbs[0]!.attributes('id')).toBe('range')
    expect(thumbs[1]!.attributes('id')).toBeUndefined()
  })
})
