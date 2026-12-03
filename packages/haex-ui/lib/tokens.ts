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

const NAMED_COLOURS = new Set(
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
const COLOUR_FUNCTION = /^(?:rgb|rgba|hsl|hsla|oklch|oklab)\(\s*[-+\d.%a-z\s,/]*\)$/i
const COLOUR_MIX = /^color-mix\(\s*in\s+[a-z0-9-]+(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?\s*,(.+)\)$/is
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
  if (HEX.test(v) || COLOUR_FUNCTION.test(v)) return true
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
