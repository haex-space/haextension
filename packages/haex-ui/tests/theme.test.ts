import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const {
  checkTokenParity,
  FIXED_TOKEN_NAMES,
  HOST_TOKEN_NAMES,
  parseThemeColours,
  withoutThemeValues,
} = await import(new URL('../lib/tokens.ts', import.meta.url).href)

const css = readFileSync(new URL('../assets/css/theme.css', import.meta.url), 'utf8')
const theme = parseThemeColours(css)

describe('theme.css and the token lists', () => {
  it('parity: every listed token is in :root, .dark and the @theme inline mapping, and nothing else is', () => {
    assert.deepEqual(checkTokenParity(css, { host: HOST_TOKEN_NAMES, fixed: FIXED_TOKEN_NAMES }), [])
  })

  it('the parity check reports each kind of difference', () => {
    const broken = css
      .replace('  --tertiary: oklch(0.84 0.17 90);\n', '')
      .replace('  --color-hover: var(--hover);\n', '')
      .replace('  --chart-5: oklch(0.645 0.246 16.439);\n', '  --chart-5: oklch(0.645 0.246 16.439);\n  --extra: oklch(0.5 0 0);\n')
    const problems = checkTokenParity(broken, { host: HOST_TOKEN_NAMES, fixed: FIXED_TOKEN_NAMES })
    assert.ok(problems.includes('missing-in-root: tertiary'))
    assert.ok(problems.includes('unmapped: hover'))
    assert.ok(problems.includes('unlisted: extra'))
    assert.ok(checkTokenParity(css, { host: HOST_TOKEN_NAMES, fixed: [...FIXED_TOKEN_NAMES, 'primary'] }).includes('overlap: primary'))
  })

  it('includes named CSS colours in token parity checks', () => {
    const withNamedColour = css.replace('--chart-5: oklch(0.769 0.188 70.08);', '--chart-5: oklch(0.769 0.188 70.08);\n  --extra: red;')
    assert.ok(checkTokenParity(withNamedColour, { host: HOST_TOKEN_NAMES, fixed: FIXED_TOKEN_NAMES }).includes('unlisted: extra'))
  })

  it('declares no name of the old neutral meaning and no brand-from/brand-to', () => {
    for (const name of [...Object.keys(theme.root), ...Object.keys(theme.dark), ...theme.mapped]) {
      assert.ok(!/^(sidebar-)?accent/.test(name), name)
      assert.ok(!name.startsWith('brand-'), name)
    }
    assert.ok(!/--(?:color-)?(?:sidebar-)?accent|brand-(?:from|to)/.test(css))
  })

  it('holds colour values only in :root and .dark', () => {
    const rest = withoutThemeValues(css)
    assert.ok(!/oklch\(|oklab\(|rgba?\(|hsla?\(|#[0-9a-f]{3,8}\b/i.test(rest), rest.match(/.{0,40}(oklch\(|rgba?\(|#[0-9a-f]{3,8}\b).{0,20}/i)?.[0])
  })

  it('keeps spacing runtime-changeable and sets the unit of haex-vault', () => {
    assert.match(css, /@theme\s*\{\s*--spacing:\s*0\.275rem;\s*\}/)
  })

  it('keeps dense controls out of the compact mobile size rules', () => {
    assert.match(css, /\[data-slot='button'\]:not\(\.haex-dense\)\.size-8/)
    assert.match(css, /\[data-slot='input'\]:not\(\.haex-dense\)\.h-9/)
    assert.match(css, /\[role='menuitem'\]:not\(\.haex-dense\)/)
  })
})

// Research R7 of spec 107: the defaults are chosen by measurement, not by eye.
type Oklch = [number, number, number]

function parseOklch(value: string): Oklch {
  const m = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec(value)
  assert.ok(m, `not a plain oklch() value: ${value}`)
  return [Number(m[1]), Number(m[2]), Number(m[3])]
}

function oklab([l, c, h]: Oklch): [number, number, number] {
  const r = (h * Math.PI) / 180
  return [l, c * Math.cos(r), c * Math.sin(r)]
}

/** Distance in OKLab (about 0.02 is a just-noticeable difference). */
function distance(a: Oklch, b: Oklch): number {
  const [x, y] = [oklab(a), oklab(b)]
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])
}

type Rgb = [number, number, number]

function linearRgb(colour: Oklch): Rgb {
  const [l, a, b] = oklab(colour)
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ].map((v) => Math.min(1, Math.max(0, v))) as Rgb
}

function luminance([r, g, b]: Rgb): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** `top` at `alpha` over `base`; browsers blend the gamma-encoded sRGB values, not the linear ones. */
function blend(top: Oklch, alpha: number, base: Oklch): Rgb {
  const encode = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)
  const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  const under = linearRgb(base)
  return linearRgb(top).map((v, i) => decode(encode(v) * alpha + encode(under[i]!) * (1 - alpha))) as Rgb
}

function contrast(a: Oklch, b: Oklch): number {
  return contrastRgb(linearRgb(a), linearRgb(b))
}

function contrastRgb(a: Rgb, b: Rgb): number {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

// The same rule as the appearance code: content on a role colour reads at 4.5:1 at least.
const MIN_CONTRAST = 4.5
// Tertiary and warning must not read as one colour (a hint is not a warning and the reverse).
const MIN_TERTIARY_WARNING_DISTANCE = 0.1

describe('the defaults of the roles', () => {
  for (const [scheme, vars] of [
    ['light', theme.root],
    ['dark', theme.dark],
  ] as const) {
    for (const role of ['primary', 'secondary', 'tertiary']) {
      it(`${scheme}: ${role}-foreground reads on ${role} (>= ${MIN_CONTRAST}:1)`, () => {
        const ratio = contrast(parseOklch(vars[role]!), parseOklch(vars[`${role}-foreground`]!))
        assert.ok(ratio >= MIN_CONTRAST, `${ratio.toFixed(2)}:1`)
      })
    }

    it(`${scheme}: tertiary is far enough from warning (OKLab >= ${MIN_TERTIARY_WARNING_DISTANCE})`, () => {
      const d = distance(parseOklch(vars.tertiary!), parseOklch(vars.warning!))
      assert.ok(d >= MIN_TERTIARY_WARNING_DISTANCE, d.toFixed(3))
    })
  }

  it('neutral secondary surfaces of the old theme stay equal: muted and hover hold one value per scheme', () => {
    assert.equal(theme.root.muted, theme.root.hover)
    assert.equal(theme.dark.muted, theme.dark.hover)
  })
})

describe('status colours in the dark scheme', () => {
  const card = parseOklch(theme.dark.card!)

  for (const role of ['destructive', 'success']) {
    it(`${role} reads as text on the card (>= ${MIN_CONTRAST}:1)`, () => {
      const ratio = contrast(parseOklch(theme.dark[role]!), card)
      assert.ok(ratio >= MIN_CONTRAST, `${ratio.toFixed(2)}:1`)
    })
  }

  it(`a focused destructive menu item reads on its tint (>= ${MIN_CONTRAST}:1)`, () => {
    const item = readFileSync(new URL('../components/shadcn/dropdown-menu/Item.vue', import.meta.url), 'utf8')
    const tint = /dark:data-\[variant=destructive\]:focus:bg-destructive\/(\d+)/.exec(item)
    assert.ok(tint, 'the item has no dark focus tint')
    const destructive = parseOklch(theme.dark.destructive!)
    const surface = blend(destructive, Number(tint[1]) / 100, parseOklch(theme.dark.popover!))
    const ratio = contrastRgb(linearRgb(destructive), surface)
    assert.ok(ratio >= MIN_CONTRAST, `${ratio.toFixed(2)}:1`)
  })
})
