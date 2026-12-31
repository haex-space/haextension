import { computed, h, render } from 'vue'

import { chosenByGamepad, isTextField, keyboardField } from '../lib/screenKeyboard'

// Every text field a gamepad chooses gets the on-screen keyboard, in every app of the layer, without
// the app doing anything. The keyboard is loaded and mounted the first time it is needed.
export default defineNuxtPlugin((nuxtApp) => {
  // The layer has no i18n of its own; the app's language is taken where it has one.
  const locale = () => (nuxtApp as { $i18n?: { locale: { value: string } } }).$i18n?.locale.value ?? document.documentElement.lang
  let mounted: Promise<void> | null = null

  async function mountAsync() {
    const { default: Keyboard } = await import('../components/ui/screen-keyboard/index.vue')
    const language = computed(() => (locale().startsWith('de') ? 'de' as const : 'en' as const))
    const node = h({ render: () => h(Keyboard, { language: language.value }) })
    node.appContext = nuxtApp.vueApp._context
    render(node, document.body.appendChild(document.createElement('div')))
  }

  window.addEventListener('click', (event) => {
    if (!isTextField(event.target) || !chosenByGamepad(event)) return
    keyboardField.value = event.target
    mounted ??= mountAsync()
    mounted.catch((error: unknown) => {
      // The next choice tries again.
      mounted = keyboardField.value = null
      console.error('[haex-ui] The on-screen keyboard cannot be shown:', error)
    })
  }, true)
})
