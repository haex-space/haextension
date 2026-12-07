import { fileURLToPath } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

// Component tests of the layer. They mount the components without Nuxt, so a component imports what it uses
// explicitly. The older `tests/*.test.ts` run with `node --test`, not here.
export default defineConfig({
  plugins: [vue()],
  // `tsconfig.json` points at `.nuxt/`, which only exists after `nuxt prepare`; the tests do not need it.
  esbuild: { tsconfigRaw: '{}' },
  resolve: {
    alias: {
      '@/lib/utils': path('./lib/utils.ts'),
      '@/components/shadcn': path('./components/shadcn'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/components/**/*.spec.ts'],
  },
})
