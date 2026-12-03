import { NAMED_COLOURS } from '../../lib/colour-names.js'

/**
 * @typedef {'colour-literal' | 'palette-class' | 'arbitrary-colour' | 'old-neutral' | 'token-parity' | 'exception'} Rule
 * @typedef {{ rule: Rule, file: string, line: number, match: string, message: string }} Finding
 * `line` is 1-based, 0 for a finding about a file as a whole or the config.
 */

/** The rules an exception may silence. */
export const COLOUR_RULES = ['colour-literal', 'palette-class', 'arbitrary-colour']
export const SILENCEABLE_RULES = [...COLOUR_RULES, 'old-neutral']

const PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const UTILITY =
  'bg|text|border(?:-[xytblrse])?|ring(?:-offset)?|from|via|to|fill|stroke|outline|decoration|divide|shadow|caret|accent|placeholder'

const PALETTE_CLASS = new RegExp(`(?<![\\w-])(?:${UTILITY})-(?:${PALETTE})-(?:50|[1-9]00|950)(?![\\w-])`, 'g')
const ARBITRARY = new RegExp(`(?<![\\w-])(?:${UTILITY})-\\[([^\\]\\s]+)\\]`, 'g')
const HEX = /(?<![\w&.#/-])#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})(?![\w-])/gi
const COLOUR_FUNCTION = /(?<![\w.-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[-+.\d][^)]*\)/g
const COLOUR_FUNCTION_WIDE =
  /(?<![\w.-])color\(\s*(?:srgb|srgb-linear|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz|xyz-d50|xyz-d65)\b[^)]*\)/g
const NAMED_COLOUR_DECLARATION = new RegExp(
  `(?:^\\s*|[;{,]\\s*)(?:color|background(?:-color)?|border(?:-(?:top|right|bottom|left|block|inline))?(?:-color)?|outline(?:-color)?|box-shadow|text-shadow|text-decoration(?:-color)?|column-rule(?:-color)?|fill|stroke|accent-color|caret-color|stop-color|flood-color|lighting-color)\\s*:\\s*[^;}]*?(?<![\\w-])(${[...NAMED_COLOURS].join('|')})(?![\\w-])`,
  'gi',
)
const OLD_UTILITY = new RegExp(
  `(?<![\\w-])(?:${UTILITY})-(?:sidebar-accent|secondary|accent)(?:-foreground)?(?![\\w-])`,
  'g',
)
const OLD_VARIABLE = /(?<![\w-])--(?:sidebar-accent|secondary|accent)(?:-foreground)?(?![\w-])/g

const NOT_A_BRAND_COLOUR = new Set(['black', 'white', 'transparent', 'currentcolor', 'current', 'inherit'])

/** A hex match is an HTML anchor, an SVG reference or a number (`#1234`), not a colour. */
/** @param {string} line @param {number} index @param {string} match */
function isReference(line, index, match) {
  const before = line.slice(Math.max(0, index - 8), index)
  if (/(?:url\(|href=["']|to=["']|for=["'])$/.test(before)) return true
  if (/^#\d+$/.test(match) && (match.length === 5 || match.length === 9)) return true
  return false
}

/** @param {string} content */
function isColourContent(content) {
  const value = content.toLowerCase()
  if (NOT_A_BRAND_COLOUR.has(value)) return false
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(value)) return true
  if (/^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*[-+.\d]/.test(value)) return true
  return NAMED_COLOURS.has(value)
}

/** Findings of one source file. `file` is only copied into the findings. */
/**
 * @param {string} file
 * @param {string} text
 * @param {{ migration: boolean }} options
 * @returns {Finding[]}
 */
export function scanText(file, text, options) {
  /** @type {Finding[]} */
  const findings = []
  const lines = text.split(/\r?\n/)
  lines.forEach((line, i) => {
    const lineNo = i + 1
    const add = (/** @type {Rule} */ rule, /** @type {string} */ match, /** @type {string} */ message) => findings.push({ rule, file, line: lineNo, match, message })
    /** @type {Array<[number, number]>} */
    const arbitrarySpans = []

    for (const m of line.matchAll(PALETTE_CLASS)) {
      add('palette-class', m[0], 'Use a role (primary, secondary, tertiary) or a surface token instead of a palette colour.')
    }
    for (const m of line.matchAll(ARBITRARY)) {
      if (!isColourContent(m[1])) continue
      arbitrarySpans.push([m.index, m.index + m[0].length])
      add('arbitrary-colour', m[0], 'Use a token instead of a fixed colour in brackets.')
    }
    const insideArbitrary = (/** @type {number} */ index) => arbitrarySpans.some(([a, b]) => index >= a && index < b)

    for (const m of line.matchAll(HEX)) {
      if (insideArbitrary(m.index) || isReference(line, m.index, m[0])) continue
      add('colour-literal', m[0], 'Use a token (bg-primary, var(--primary)) instead of a colour literal.')
    }
    for (const re of [COLOUR_FUNCTION, COLOUR_FUNCTION_WIDE]) {
      for (const m of line.matchAll(re)) {
        if (insideArbitrary(m.index)) continue
        add('colour-literal', m[0], 'Use a token (bg-primary, var(--primary)) instead of a colour literal.')
      }
    }
    for (const m of line.matchAll(NAMED_COLOUR_DECLARATION)) {
      if (NOT_A_BRAND_COLOUR.has(m[1].toLowerCase())) continue
      const colourIndex = m.index + m[0].lastIndexOf(m[1])
      if (insideArbitrary(colourIndex)) continue
      if (line.lastIndexOf('url(', colourIndex) > line.lastIndexOf(')', colourIndex)) continue
      add('colour-literal', m[1], 'Use a token instead of a named colour literal.')
    }

    if (options.migration) {
      for (const re of [OLD_UTILITY, OLD_VARIABLE]) {
        for (const m of line.matchAll(re)) {
          add('old-neutral', m[0], 'Decide: a neutral surface becomes muted or hover (sidebar-hover); a brand use keeps secondary.')
        }
      }
    }
  })
  return findings.sort((a, b) => a.line - b.line)
}
