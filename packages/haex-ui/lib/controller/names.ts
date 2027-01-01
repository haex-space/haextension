// What is printed on a controller's buttons, by its maker.

type Maker = 'xbox' | 'playstation' | 'nintendo'

const NAMES: Record<Maker, Record<number, string>> = {
  xbox: { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'Select', 9: 'Start', 10: 'LS', 11: 'RS' },
  playstation: { 0: '✕', 1: '○', 2: '□', 3: '△', 4: 'L1', 5: 'R1', 6: 'L2', 7: 'R2', 8: 'Select', 9: 'Start', 10: 'L3', 11: 'R3' },
  nintendo: { 0: 'B', 1: 'A', 2: 'Y', 3: 'X', 4: 'L', 5: 'R', 6: 'ZL', 7: 'ZR', 8: 'Select', 9: 'Start', 10: 'LS', 11: 'RS' },
}

/** From the id the browser gives a pad; the ones it does not tell are named like an Xbox controller. */
export function makerOf(id: string): Maker {
  if (/054c|playstation|dualshock|dualsense|sony/i.test(id)) return 'playstation'
  if (/057e|nintendo|switch|joy-?con/i.test(id)) return 'nintendo'
  return 'xbox'
}

export const buttonName = (button: number, padId = ''): string => NAMES[makerOf(padId)][button] ?? String(button)

/** The id of the first connected pad, or none. */
export const connectedPadId = (): string => [...(navigator.getGamepads?.() ?? [])].find(Boolean)?.id ?? ''
