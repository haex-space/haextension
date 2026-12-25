import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: { '~': fileURLToPath(new URL('./app', import.meta.url)) },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['*.test.ts', 'app/**/*.test.ts', 'tests/**/*.test.ts'],
  },
})
