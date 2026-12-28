import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'

import { useFullscreen } from '../../composables/useFullscreen'

function setup(requestFullscreen: () => Promise<void>) {
  Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true })
  Element.prototype.requestFullscreen = requestFullscreen
  let fullscreen!: ReturnType<typeof useFullscreen>
  const wrapper = mount(defineComponent({
    setup() {
      const target = ref<HTMLElement | null>(null)
      fullscreen = useFullscreen(target)
      return () => h('div', { ref: target })
    },
  }))
  return { wrapper, fullscreen }
}

describe('useFullscreen', () => {
  afterEach(() => vi.restoreAllMocks())

  it('keeps offering full screen after a refused request', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const request = vi.fn().mockRejectedValue(new TypeError('refused'))
    const { wrapper, fullscreen } = setup(request)
    await fullscreen.toggle()
    expect(fullscreen.available.value).toBe(true)
    await fullscreen.toggle()
    expect(request).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})
