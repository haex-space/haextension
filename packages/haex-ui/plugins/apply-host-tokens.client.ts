import { bindHostTokens } from '../lib/apply-host-tokens'

// Applies the colours the host sends in its context (`$haexVault.state.value.context.tokens`, spec 107
// contracts/token-map.md) to this document's <html>. Without the SDK or an older host nothing happens
// and the theme's defaults stay.
//
// The SDK's own plugin provides `$haexVault` and is registered by its module, so this plugin cannot
// assume it ran before: bind once all plugins are done.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('app:created', () => {
    bindHostTokens((nuxtApp as { $haexVault?: unknown }).$haexVault, document.documentElement)
  })
})
