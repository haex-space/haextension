import { bindHostScheme } from '../lib/controller/scheme'

// In an extension, the buttons mean what the person set in haex-vault, which puts the scheme on the window.
export default defineNuxtPlugin(() => bindHostScheme(window))
