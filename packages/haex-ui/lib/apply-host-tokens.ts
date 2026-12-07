import { watch } from 'vue'

// Node 22's native TypeScript test runner needs this extension; the consuming app's tsconfig does not enable it.
// @ts-ignore TS5097: keep the .ts path for Node's ESM loader. (not ts-expect-error: consumers whose tsconfig allows .ts imports see no error)
import { applyTokens, type StyleTarget } from './tokens.ts'

/** What the layer needs of the SDK's `$haexVault`: a ref of the state with the host's context (duck-typed, no SDK import). */
interface HaexVaultLike {
  state?: { value?: { context?: { tokens?: unknown } | null } | null }
}

/**
 * Applies `context.tokens` of the host to `el` now and on every change of the context. Does nothing when there is
 * no `$haexVault`, no state or no tokens (an app without the SDK, an older host). Returns a function that stops it.
 */
export function bindHostTokens(haexVault: unknown, el: StyleTarget): () => void {
  const vault = haexVault as HaexVaultLike | null | undefined
  const state = vault?.state
  if (!state || typeof state !== 'object' || !('value' in state)) return () => {}
  let applied: Set<string> = new Set()
  return watch(
    () => state.value?.context?.tokens,
    (tokens) => {
      applied = applyTokens(el, tokens, applied)
    },
    { immediate: true, deep: true, flush: 'sync' },
  )
}
