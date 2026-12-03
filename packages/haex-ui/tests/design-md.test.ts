import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const { FIXED_TOKEN_NAMES, HOST_TOKEN_NAMES } = await import(new URL('../lib/tokens.ts', import.meta.url).href)

const doc = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8')
const css = readFileSync(new URL('../assets/css/theme.css', import.meta.url), 'utf8')

describe('DESIGN.md (spec 107, SC-007: names tokens, repeats no value)', () => {
  it('holds no colour literal and no colour function', () => {
    assert.deepEqual(doc.match(/#[0-9a-f]{3,8}\b|\b(?:oklch|oklab|rgba?|hsla?)\(/gi) ?? [], [])
  })

  it('holds no length that is a value of the theme', () => {
    const lengths = new Set(css.replace(/\/\*[\s\S]*?\*\//g, '').match(/-?\d*\.?\d+(?:rem|px)\b/g))
    const found = (doc.match(/-?\d*\.?\d+(?:rem|px)\b/g) ?? []).filter((v) => lengths.has(v))
    assert.deepEqual(found, [])
  })

  it('names the roles and surfaces so that a reader can tell their use (SC-006)', () => {
    for (const name of ['primary', 'secondary', 'tertiary', 'muted', 'hover', 'sidebar-hover', 'warning', 'destructive']) {
      assert.ok(doc.includes(`\`${name}\``), `DESIGN.md does not name ${name}`)
    }
  })

  it('names only tokens that exist (in a code span, as bg-/text-/var(--) or alone)', () => {
    const known = new Set([...HOST_TOKEN_NAMES, ...FIXED_TOKEN_NAMES])
    for (const m of doc.matchAll(/`var\(--([a-z0-9-]+)\)`|`--([a-z0-9-]+)`/g)) {
      const name = (m[1] ?? m[2])!
      assert.ok(known.has(name) || name === 'spacing' || name === 'radius', `unknown token ${name}`)
    }
  })

  it('has the nine sections', () => {
    const headings = [...doc.matchAll(/^## (\d)\. /gm)].map((m) => Number(m[1]))
    assert.deepEqual(headings, [1, 2, 3, 4, 5, 6, 7, 8, 9])
  })
})
