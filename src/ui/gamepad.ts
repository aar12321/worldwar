/**
 * Playing with a controller. The parts that decide things are plain functions here, so they can be tested without one; `useGamepad.ts`
 * reads the real controller and acts.
 */

/** The standard layout a browser reports, by what is printed on an Xbox pad (and where that is on a PlayStation one). */
export const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 } as const
export type PadButton = keyof typeof PAD

export type Dir = 'up' | 'down' | 'left' | 'right'

export interface PadRow {
  button: string
  does: string
}

/** What each button does, for the help sheet. */
export const PAD_ROWS: PadRow[] = [
  { button: 'Left stick or D-pad', does: 'Move between buttons; change a slider or a list' },
  { button: 'Right stick', does: 'Turn the globe' },
  { button: 'LT and RT', does: 'Zoom out and in' },
  { button: 'A (Cross)', does: 'Press the button you are on' },
  { button: 'B (Circle)', does: 'Close or go back' },
  { button: 'X (Square)', does: 'Next turn, or play and pause a live game' },
  { button: 'Y (Triangle)', does: 'Pick the country in the middle of the screen' },
  { button: 'LB and RB', does: 'Previous and next desk; with a tabbed desk open, its tabs' },
  { button: 'Start', does: 'Settings' },
  { button: 'Back (Share)', does: 'Help' },
]

/** Pushing the stick less than this is a thumb resting on it. */
export const DEAD = 0.28

/** A stick's push past the dead zone, from 0 to 1 and gentle at first. */
export function stick(v: number | undefined): number {
  const x = v ?? 0
  const over = Math.max(0, Math.abs(x) - DEAD) / (1 - DEAD)
  return Math.sign(x) * over * over
}

/** The way the D-pad or the left stick points, if it does. */
export function direction(pad: { axes: readonly number[]; buttons: readonly { pressed: boolean }[] }): Dir | null {
  for (const d of ['up', 'down', 'left', 'right'] as const) if (pad.buttons[PAD[d]]?.pressed) return d
  const [x = 0, y = 0] = pad.axes
  if (Math.max(Math.abs(x), Math.abs(y)) < 0.55) return null
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up'
}

/** Whether a held direction counts again now: at once, then after a pause, then steadily. */
export function createRepeat(first = 380, then = 110) {
  let held: Dir | null = null
  let next = 0
  return (d: Dir | null, now: number): Dir | null => {
    if (d !== held) {
      held = d
      next = now + first
      return d
    }
    if (!d || now < next) return null
    next = now + then
    return d
  }
}

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

const gap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.max(a0, b0) - Math.min(a1, b1))

/**
 * The box a press in a direction leads to: ahead of where you are, near, and best of all in line with it. -1 when there is none.
 */
export function nextBox(from: Box, boxes: readonly Box[], dir: Dir): number {
  const across = dir === 'left' || dir === 'right'
  const cx = (b: Box) => (b.left + b.right) / 2
  const cy = (b: Box) => (b.top + b.bottom) / 2
  let best = -1
  let score = Infinity
  boxes.forEach((b, i) => {
    const ahead = dir === 'right' ? cx(b) - cx(from) : dir === 'left' ? cx(from) - cx(b) : dir === 'down' ? cy(b) - cy(from) : cy(from) - cy(b)
    if (ahead < 2) return
    const along = across ? gap(from.left, from.right, b.left, b.right) : gap(from.top, from.bottom, b.top, b.bottom)
    const aside = across ? gap(from.top, from.bottom, b.top, b.bottom) : gap(from.left, from.right, b.left, b.right)
    const off = across ? Math.abs(cy(b) - cy(from)) : Math.abs(cx(b) - cx(from))
    // Side by side in a row is not "below": something must be clear of this one, or mostly ahead of it.
    if (along === 0 && ahead < (across ? (from.right - from.left) / 2 : (from.bottom - from.top) / 2)) return
    const s = along + ahead * 0.15 + aside * 2.6 + off * 0.12
    if (s < score) {
      score = s
      best = i
    }
  })
  return best
}
