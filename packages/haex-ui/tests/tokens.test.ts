import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

const {
  FIXED_TOKEN_NAMES,
  HOST_TOKEN_NAMES,
  parseTokenMap,
} = await import(new URL('../lib/tokens.ts', import.meta.url).href)

// contracts/theme.md of spec 107: "Brand roles" and "Neutral surfaces and text".
const EXPECTED_HOST = [
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'tertiary',
  'tertiary-foreground',
  'ring',
  'sidebar-primary',
  'sidebar-primary-foreground',
  'sidebar-ring',
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'muted',
  'muted-foreground',
  'hover',
  'hover-foreground',
  'border',
  'input',
  'sidebar',
  'sidebar-foreground',
  'sidebar-hover',
  'sidebar-hover-foreground',
  'sidebar-border',
]

// contracts/theme.md: "Fixed colours".
const EXPECTED_FIXED = [
  'destructive',
  'destructive-foreground',
  'error',
  'error-foreground',
  'success',
  'success-foreground',
  'warning',
  'warning-foreground',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
]

describe('token lists', () => {
  it('host list equals the contract (27 names)', () => {
    assert.equal(HOST_TOKEN_NAMES.length, 27)
    assert.deepEqual([...HOST_TOKEN_NAMES].sort(), [...EXPECTED_HOST].sort())
  })

  it('fixed list equals the contract', () => {
    assert.deepEqual([...FIXED_TOKEN_NAMES].sort(), [...EXPECTED_FIXED].sort())
  })

  it('the two lists are disjoint and hold no duplicates', () => {
    const all = [...HOST_TOKEN_NAMES, ...FIXED_TOKEN_NAMES]
    assert.equal(new Set(all).size, all.length)
  })

  it('has no name of the old neutral meaning', () => {
    for (const name of [...HOST_TOKEN_NAMES, ...FIXED_TOKEN_NAMES]) {
      assert.ok(!/^(sidebar-)?accent/.test(name), name)
      assert.ok(!name.startsWith('brand-'), name)
      assert.ok(!name.startsWith('--'), `${name} must be written without --`)
    }
  })
})

describe('parseTokenMap', () => {
  it('keeps known names with a valid colour and returns them with --', () => {
    assert.deepEqual(
      parseTokenMap({
        primary: 'oklch(0.628 0.137 237)',
        '--secondary': '#c026d3',
        tertiary: 'rgb(245 158 11)',
        muted: 'hsl(240 5% 96%)',
        hover: 'oklab(0.9 0 0)',
        border: 'red',
        card: 'color-mix(in oklab, oklch(0.5 0.1 200) 40%, white)',
      }),
      {
        '--primary': 'oklch(0.628 0.137 237)',
        '--secondary': '#c026d3',
        '--tertiary': 'rgb(245 158 11)',
        '--muted': 'hsl(240 5% 96%)',
        '--hover': 'oklab(0.9 0 0)',
        '--border': 'red',
        '--card': 'color-mix(in oklab, oklch(0.5 0.1 200) 40%, white)',
      },
    )
  })

  it('accepts a name with and without the -- prefix as the same entry', () => {
    assert.deepEqual(parseTokenMap({ '--primary': 'red' }), parseTokenMap({ primary: 'red' }))
  })

  it('drops unknown names, fixed names, non-strings and invalid colours', () => {
    assert.deepEqual(
      parseTokenMap({
        primary: 'oklch(0.6 0.1 237)',
        nope: 'red',
        destructive: 'red',
        secondary: 12,
        tertiary: null,
        muted: 'not-a-colour',
        hover: 'url(javascript:alert(1))',
        border: 'red; background: url(x)',
        card: 'var(--primary)',
        popover: '',
      }),
      { '--primary': 'oklch(0.6 0.1 237)' },
    )
  })

  it('rejects malformed colour functions and accepts supported RGB and HSL forms', () => {
    assert.deepEqual(parseTokenMap({ primary: 'rgb()', secondary: 'rgb(1 2)', tertiary: 'oklch(garbage)' }), {})
    assert.deepEqual(parseTokenMap({ primary: 'rgb(245 158 11)', secondary: 'rgba(245, 158, 11, 0.5)', tertiary: 'hsl(120 50% 50%)' }), {
      '--primary': 'rgb(245 158 11)',
      '--secondary': 'rgba(245, 158, 11, 0.5)',
      '--tertiary': 'hsl(120 50% 50%)',
    })
  })

  it('returns {} for null, undefined, arrays and non-objects without throwing', () => {
    for (const input of [null, undefined, [], ['primary'], 'primary', 3, true]) {
      assert.deepEqual(parseTokenMap(input), {})
    }
  })
})
