// The one list of colour tokens of the theme (spec 107, data-model.md "Token lists").
// Names are written without the `--` prefix.

/** Colour variables a host may send and the user may change (brand roles and neutral surfaces). */
export const HOST_TOKEN_NAMES: readonly string[] = [
  // Brand roles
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
  // Neutral surfaces and text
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

/** Colour variables the theme defines and no host sends (status and chart colours). */
export const FIXED_TOKEN_NAMES: readonly string[] = [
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

const HOST_NAMES = new Set(HOST_TOKEN_NAMES)

export const NAMED_COLOURS = new Set(
  (
    'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood ' +
    'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod ' +
    'darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon ' +
    'darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray ' +
    'dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green ' +
    'greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon ' +
    'lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon ' +
    'lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen ' +
    'magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue ' +
    'mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy ' +
    'oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred ' +
    'papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown ' +
    'salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen ' +
    'steelblue tan teal thistle tomato transparent turquoise violet wheat white whitesmoke yellow yellowgreen'
  ).split(' '),
)

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const CSS_NUMBER = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+-]?\\d+)?'
const CSS_COMPONENT = `(?:${CSS_NUMBER}%?|none)`
const CSS_ALPHA = `(?:${CSS_NUMBER}%?|none)`
const CSS_RGB_FUNCTION = new RegExp(
  `^rgba?\\(\\s*(?:${CSS_COMPONENT}\\s*,\\s*${CSS_COMPONENT}\\s*,\\s*${CSS_COMPONENT}(?:\\s*,\\s*${CSS_ALPHA})?|${CSS_COMPONENT}\\s+${CSS_COMPONENT}\\s+${CSS_COMPONENT}(?:\\s*\\/\\s*${CSS_ALPHA})?)\\s*\\)$`,
  'i',
)
const CSS_HSL_FUNCTION = new RegExp(
  `^hsla?\\(\\s*(?:${CSS_NUMBER}(?:deg|grad|rad|turn)?|none)\\s*(?:,\\s*|\\s+)${CSS_COMPONENT}\\s*(?:,\\s*|\\s+)${CSS_COMPONENT}(?:\\s*(?:,\\s*|\\s*\\/\\s*)${CSS_ALPHA})?\\s*\\)$`,
  'i',
)
const CSS_OK_FUNCTION = new RegExp(
  `^(?:oklch|oklab)\\(\\s*${CSS_COMPONENT}\\s+${CSS_COMPONENT}\\s+${CSS_COMPONENT}(?:\\s*\\/\\s*${CSS_ALPHA})?\\s*\\)$`,
  'i',
)
const COLOUR_MIX = /^color-mix\(\s*in\s+(?:srgb|srgb-linear|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz|xyz-d50|xyz-d65|hsl|hwb|lab|lch|oklab|oklch)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?\s*,(.+)\)$/is
const MIX_STOP = /^(.*?)(?:\s+\d+(?:\.\d+)?%)?$/s

/** Splits at the commas that are not inside parentheses. */
function splitTopLevel(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '(') depth++
    else if (c === ')') depth--
    else if (c === ',' && depth === 0) {
      parts.push(text.slice(start, i))
      start = i + 1
    }
  }
  parts.push(text.slice(start))
  return parts
}

/** True for a CSS colour the layer accepts from a host: hex, rgb/hsl/oklch/oklab, a colour name, color-mix of those. */
export function isCssColour(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const v = value.trim()
  if (!v || v.length > 200) return false
  if (HEX.test(v) || CSS_RGB_FUNCTION.test(v) || CSS_HSL_FUNCTION.test(v) || CSS_OK_FUNCTION.test(v)) return true
  if (NAMED_COLOURS.has(v.toLowerCase())) return true
  const mix = COLOUR_MIX.exec(v)
  if (!mix) return false
  const stops = splitTopLevel(mix[1]!)
  if (stops.length !== 2) return false
  return stops.every((stop) => {
    const colour = MIX_STOP.exec(stop.trim())?.[1]?.trim()
    return colour !== undefined && isCssColour(colour)
  })
}

/**
 * The valid, known entries of a map a host sent, as `{ '--name': value }`.
 * A name is accepted with or without `--`; unknown names, fixed names, non-strings and invalid colours are dropped.
 * Never throws.
 */
export function parseTokenMap(input: unknown): Record<string, string> {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return {}
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(input)) {
    const name = key.startsWith('--') ? key.slice(2) : key
    if (!HOST_NAMES.has(name) || !isCssColour(value)) continue
    out[`--${name}`] = value.trim()
  }
  return out
}

export interface ThemeColours {
  /** Colour variables declared in the top-level `:root` rule(s), name without `--`. */
  root: Record<string, string>
  /** Colour variables declared in the top-level `.dark` rule(s). */
  dark: Record<string, string>
  /** Names that `@theme inline` maps with `--color-<name>: var(--<name>)`. */
  mapped: Set<string>
}

/** The top-level rules of a stylesheet as `[prelude, body]` pairs (comments removed, nested blocks kept in the body). */
function topLevelRules(css: string): Array<[string, string]> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules: Array<[string, string]> = []
  let depth = 0
  let preludeStart = 0
  let bodyStart = 0
  let prelude = ''
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '{') {
      if (depth === 0) {
        prelude = text.slice(preludeStart, i).trim()
        bodyStart = i + 1
      }
      depth++
    } else if (c === '}') {
      depth--
      if (depth === 0) {
        rules.push([prelude, text.slice(bodyStart, i)])
        preludeStart = i + 1
      }
    } else if (c === ';' && depth === 0) {
      preludeStart = i + 1
    }
  }
  return rules
}

function colourDeclarations(body: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of body.matchAll(/(?:^|[;{\s])--([a-z0-9-]+)\s*:\s*([^;{}]+);/gi)) {
    const value = m[2]!.trim()
    if (isCssColour(value)) out[m[1]!] = value
  }
  return out
}

/** Reads the colour variables of a theme stylesheet: `:root`, `.dark` and the `@theme inline` mappings. */
export function parseThemeColours(themeCss: string): ThemeColours {
  const result: ThemeColours = { root: {}, dark: {}, mapped: new Set() }
  for (const [prelude, body] of topLevelRules(themeCss)) {
    if (prelude === ':root') Object.assign(result.root, colourDeclarations(body))
    else if (prelude === '.dark') Object.assign(result.dark, colourDeclarations(body))
    else if (prelude === '@theme inline') {
      for (const m of body.matchAll(/--color-([a-z0-9-]+)\s*:\s*var\(--([a-z0-9-]+)\)\s*;/gi)) {
        if (m[1] === m[2]) result.mapped.add(m[1]!)
      }
    }
  }
  return result
}

/** The stylesheet without its top-level `:root` and `.dark` rules and without comments (what must hold no colour literal). */
export function withoutThemeValues(themeCss: string): string {
  return topLevelRules(themeCss)
    .filter(([prelude]) => prelude !== ':root' && prelude !== '.dark')
    .map(([prelude, body]) => `${prelude} {${body}}`)
    .join('\n')
}

/**
 * The differences between the colour variables of a theme and the token lists; empty when they agree.
 * Each line names the problem and the token (`missing-in-dark: tertiary`).
 */
export function checkTokenParity(
  themeCss: string,
  lists: { host: readonly string[]; fixed: readonly string[] },
): string[] {
  const { root, dark, mapped } = parseThemeColours(themeCss)
  const problems: string[] = []
  const known = new Set([...lists.host, ...lists.fixed])
  for (const name of lists.host) {
    if (lists.fixed.includes(name)) problems.push(`overlap: ${name}`)
  }
  for (const name of known) {
    if (!(name in root)) problems.push(`missing-in-root: ${name}`)
    if (!(name in dark)) problems.push(`missing-in-dark: ${name}`)
    if (!mapped.has(name)) problems.push(`unmapped: ${name}`)
  }
  for (const name of new Set([...Object.keys(root), ...Object.keys(dark)])) {
    if (!known.has(name)) problems.push(`unlisted: ${name}`)
  }
  for (const name of mapped) {
    if (!known.has(name)) problems.push(`mapped-but-unlisted: ${name}`)
  }
  return problems
}

/** The part of an element `applyTokens` needs: `document.documentElement` or a test stub. */
export interface StyleTarget {
  style: {
    setProperty(name: string, value: string): void
    removeProperty(name: string): unknown
  }
}

/**
 * Applies a map a host sent to `el.style` and returns the names it set (pass them back with the next map).
 * Entries that are unknown or invalid are dropped; names set by an earlier map that the new one lacks are removed.
 * It never touches a property it did not set itself.
 */
export function applyTokens(el: StyleTarget, next: unknown, applied: ReadonlySet<string>): Set<string> {
  const map = parseTokenMap(next)
  for (const name of applied) {
    if (!(name in map)) el.style.removeProperty(name)
  }
  for (const [name, value] of Object.entries(map)) el.style.setProperty(name, value)
  return new Set(Object.keys(map))
}
