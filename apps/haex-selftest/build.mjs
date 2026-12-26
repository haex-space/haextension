// Bundles the frame page of the self-test extension into dist/, which `haex sign` packages.
import { copyFile, mkdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const at = (path) => fileURLToPath(new URL(path, import.meta.url))

await rm(at('dist'), { recursive: true, force: true })
await mkdir(at('dist'))
await build({
  entryPoints: [at('src/main.js')],
  outfile: at('dist/app.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  // The SDK's entry imports `path` and `url` for its Node helpers only; the frame gets empty modules.
  alias: { path: at('empty.js'), url: at('empty.js') },
  legalComments: 'eof',
})
await copyFile(at('src/index.html'), at('dist/index.html'))
