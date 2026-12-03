import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

import { scanText } from '../scripts/design-check/rules.js'

function scan(name: string, migration = false): Array<[string, number, string]> {
  const text = readFileSync(new URL(`./fixtures/design-check/${name}`, import.meta.url), 'utf8')
  return scanText(name, text, { migration }).map((f) => [f.rule, f.line, f.match])
}

describe('design check rules', () => {
  it('finds colour literals with file line', () => {
    assert.deepEqual(scan('literal.vue'), [
      ['colour-literal', 2, '#0ea5e9'],
      ['colour-literal', 5, 'rgb(0 0 0)'],
    ])
  })

  it('finds palette classes, with a variant prefix too', () => {
    assert.deepEqual(scan('palette.vue'), [
      ['palette-class', 2, 'bg-blue-500'],
      ['palette-class', 3, 'text-rose-300'],
    ])
  })

  it('finds arbitrary colour values once, not as a literal as well', () => {
    assert.deepEqual(scan('arbitrary.vue'), [
      ['arbitrary-colour', 2, 'bg-[#0ea5e9]'],
      ['arbitrary-colour', 3, 'text-[red]'],
    ])
  })

  it('reports the old neutral names only in migration mode', () => {
    assert.deepEqual(scan('old-neutral.vue'), [])
    assert.deepEqual(scan('old-neutral.vue', true), [
      ['old-neutral', 2, 'bg-accent'],
      ['old-neutral', 3, 'bg-secondary'],
      ['old-neutral', 7, '--sidebar-accent'],
    ])
  })

  it('finds nothing in a clean source (black/white, url(#…), href, tokens, theme colour mixes)', () => {
    assert.deepEqual(scan('clean.vue'), [])
  })

  it('migration mode flags every use of secondary, also in the clean source', () => {
    assert.deepEqual(scan('clean.vue', true), [['old-neutral', 8, 'bg-secondary']])
  })

  it('does not flag the foreground suffix twice and flags it as one match', () => {
    const found = scanText('x.vue', '<i class="text-secondary-foreground bg-sidebar-accent-foreground"/>', { migration: true })
    assert.deepEqual(found.map((f) => f.match), ['text-secondary-foreground', 'bg-sidebar-accent-foreground'])
  })

  it('finds the colour functions and ignores method calls and var() arguments', () => {
    const line = (s: string) => scanText('x.ts', s, { migration: false }).map((f) => f.match)
    assert.deepEqual(line('a = hsl(210 40% 96%)'), ['hsl(210 40% 96%)'])
    assert.deepEqual(line('a = oklch(0.6 0.1 237)'), ['oklch(0.6 0.1 237)'])
    assert.deepEqual(line('a = color(display-p3 1 0 0)'), ['color(display-p3 1 0 0)'])
    assert.deepEqual(line('a = x.color(1)'), [])
    assert.deepEqual(line('a = rgb(var(--x))'), [])
    assert.deepEqual(line('a = "#abc" + "#ABCDEF80"'), ['#abc', '#ABCDEF80'])
    assert.deepEqual(line('see #1234 and #12'), [])
  })

  it('finds named colour literals in style declarations but ignores token names and URLs', () => {
    const line = (s: string) => scanText('x.css', s, { migration: false }).map((f) => f.match)
    assert.deepEqual(line('.button { color: red; border: 1px solid blue; }'), ['red', 'blue'])
    assert.deepEqual(line('  color: red;\n  border: 1px solid blue;'), ['red', 'blue'])
    assert.deepEqual(line('.button { color: var(--red); background: url(red.png); font-family: red; }'), [])
  })
})
