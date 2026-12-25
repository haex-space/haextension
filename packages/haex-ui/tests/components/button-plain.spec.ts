import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { Button, buttonVariants } from '@/components/shadcn/button'

describe('ShadcnButton plain', () => {
  it('brings no colour, height or padding', () => {
    const classes = buttonVariants({ variant: 'plain', size: 'none' }).split(/\s+/)
    expect(classes.filter((c) => /^(?:hover:)?bg-|^(?:h|px|py|size)-/.test(c))).toEqual([])
  })

  it('stays a button that keeps the caller classes', () => {
    const wrapper = mount(Button, { props: { variant: 'plain', size: 'none' }, attrs: { class: 'w-full' }, slots: { default: 'Row' } })
    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.classes()).toContain('w-full')
  })

  it('says that it is plain, for the least touch height of the theme', () => {
    const wrapper = mount(Button, { props: { variant: 'plain', size: 'none' } })
    expect(wrapper.attributes('data-variant')).toBe('plain')
  })
})
