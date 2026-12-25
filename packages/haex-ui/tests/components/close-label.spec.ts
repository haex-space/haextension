import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { DialogRoot } from 'reka-ui'

import DialogContent from '@/components/shadcn/dialog/Content.vue'
import DialogScrollContent from '@/components/shadcn/dialog/ScrollContent.vue'
import SheetContent from '@/components/shadcn/sheet/SheetContent.vue'

async function closeText(content: typeof DialogContent, props: Record<string, unknown>) {
  const wrapper = mount(
    defineComponent({ setup: () => () => h(DialogRoot, { open: true }, () => h(content, props)) }),
    { attachTo: document.body },
  )
  await flushPromises()
  const text = document.body.querySelector('.sr-only')?.textContent?.trim()
  wrapper.unmount()
  return text
}

describe('close button of dialog and sheet', () => {
  afterEach(() => (document.body.innerHTML = ''))

  for (const [name, content] of Object.entries({ DialogContent, DialogScrollContent, SheetContent })) {
    it(`${name} says "Close" unless the app passes its own word`, async () => {
      expect(await closeText(content, {})).toBe('Close')
      expect(await closeText(content, { closeLabel: 'Schließen' })).toBe('Schließen')
    })
  }
})
