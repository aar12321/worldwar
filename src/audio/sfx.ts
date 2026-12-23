import { bell, drum, hz, noise, tone, type Desk } from './voices'

/** Every effect the game plays, by what it means. `s` is how strong it is, 0 to 1, for the ones that come in sizes. */
export const SFX = {
  /** A button. Meant to be felt more than heard. */
  click: (d: Desk, t: number) => {
    tone(d, { at: t, freq: 1150, to: 780, slideTime: 0.03, level: 0.05, attack: 0.002, release: 0.045 })
    noise(d, { at: t, type: 'highpass', freq: 3500, level: 0.02, attack: 0.001, release: 0.02 })
  },
  /** An order is given. */
  order: (d: Desk, t: number) => {
    tone(d, { at: t, freq: hz('D5'), level: 0.09, attack: 0.004, release: 0.14, type: 'triangle', wet: 0.15 })
    tone(d, { at: t + 0.07, freq: hz('A5'), level: 0.1, attack: 0.004, release: 0.22, type: 'triangle', wet: 0.25 })
  },
  /** An order is taken back. */
  undo: (d: Desk, t: number) => {
    tone(d, { at: t, freq: hz('A4'), level: 0.08, attack: 0.004, release: 0.12, type: 'triangle', wet: 0.15 })
    tone(d, { at: t + 0.07, freq: hz('D4'), level: 0.08, attack: 0.004, release: 0.2, type: 'triangle', wet: 0.2 })
  },
  success: (d: Desk, t: number) => {
    ;['D5', 'F5', 'A5'].forEach((n, i) => bell(d, { at: t + i * 0.075, freq: hz(n), level: 0.085, release: 0.7, depth: 0.7, wet: 0.35 }))
  },
  error: (d: Desk, t: number) => {
    for (const i of [0, 1]) tone(d, { at: t + i * 0.11, freq: 185 - i * 25, level: 0.13, attack: 0.004, hold: 0.03, release: 0.1, type: 'square', cutoff: 700, wet: 0.1 })
  },
  /** Word from the world: an offer, a decision to make. */
  notice: (d: Desk, t: number) => {
    bell(d, { at: t, freq: hz('A5'), level: 0.09, release: 1, wet: 0.45 })
    bell(d, { at: t + 0.14, freq: hz('E5'), level: 0.08, release: 1.2, wet: 0.45 })
  },
  /** Something is coming for you. */
  alarm: (d: Desk, t: number) => {
    for (let i = 0; i < 3; i++) {
      tone(d, { at: t + i * 0.42, freq: 440, to: 640, slideTime: 0.3, level: 0.12, attack: 0.03, hold: 0.18, release: 0.12, type: 'sawtooth', cutoff: 1500, detune: 6, wet: 0.35 })
    }
  },
  /** A month begins: a drum far off and air moving. */
  turn: (d: Desk, t: number) => {
    drum(d, { at: t, level: 0.34, freq: 58, release: 0.8, wet: 0.5 })
    noise(d, { at: t, type: 'bandpass', freq: 300, to: 1600, q: 0.8, level: 0.05, attack: 0.28, release: 0.45, wet: 0.5 })
    bell(d, { at: t + 0.2, freq: hz('D5'), level: 0.05, release: 1.6, wet: 0.7 })
  },
  /** War is declared, by you or on you. */
  war: (d: Desk, t: number) => {
    drum(d, { at: t, level: 0.5, freq: 50, release: 1.1, wet: 0.5 })
    drum(d, { at: t + 0.26, level: 0.4, freq: 50, release: 1, wet: 0.5 })
    ;['D3', 'A3', 'D4', 'F4'].forEach((n) => tone(d, { at: t + 0.5, freq: hz(n), level: 0.075, attack: 0.09, hold: 0.7, release: 1.2, type: 'sawtooth', cutoff: 1100, detune: 7, wet: 0.6 }))
    drum(d, { at: t + 0.5, level: 0.55, freq: 45, release: 1.5, wet: 0.6 })
  },
  peace: (d: Desk, t: number) => {
    ;['F3', 'C4', 'A4', 'E5'].forEach((n, i) => tone(d, { at: t + i * 0.14, freq: hz(n), level: 0.08, attack: 0.12, hold: 0.5, release: 1.6, type: 'triangle', wet: 0.6 }))
  },
  /** One exchange of a battle. */
  volley: (d: Desk, t: number, s = 0.5) => {
    const n = 3 + Math.round(s * 4)
    for (let i = 0; i < n; i++) {
      const at = t + i * 0.085 + ((i * 37) % 11) * 0.004
      noise(d, { at, freq: 2600 - i * 180, to: 260, level: 0.1 + 0.12 * s, attack: 0.002, release: 0.13, wet: 0.3 })
      tone(d, { at, freq: 150, to: 48, slideTime: 0.1, level: 0.12 + 0.16 * s, attack: 0.002, release: 0.16, wet: 0.2 })
    }
    SFX.blast(d, t + n * 0.085, s * 0.7)
  },
  blast: (d: Desk, t: number, s = 0.5) => {
    noise(d, { at: t, freq: 2400, to: 70, level: 0.2 + 0.3 * s, attack: 0.004, release: 0.5 + 1.1 * s, wet: 0.45 })
    tone(d, { at: t, freq: 120, to: 32, slideTime: 0.3, level: 0.25 + 0.3 * s, attack: 0.003, release: 0.4 + 0.6 * s, wet: 0.2 })
  },
  /** A shield or an interceptor stops a missile. */
  intercept: (d: Desk, t: number) => {
    bell(d, { at: t, freq: 1480, level: 0.09, release: 0.5, ratio: 3.3, depth: 2, wet: 0.5 })
    noise(d, { at: t, type: 'bandpass', freq: 3200, to: 900, q: 1.2, level: 0.12, attack: 0.002, release: 0.35, wet: 0.4 })
  },
  launch: (d: Desk, t: number) => {
    noise(d, { at: t, type: 'bandpass', freq: 220, to: 2200, q: 0.9, level: 0.22, attack: 0.1, hold: 0.2, release: 1, wet: 0.4 })
    tone(d, { at: t, freq: 55, to: 95, slideTime: 1, level: 0.16, attack: 0.05, hold: 0.2, release: 0.8, type: 'triangle', wet: 0.2 })
  },
  nuke: (d: Desk, t: number) => {
    noise(d, { at: t, type: 'highpass', freq: 5000, level: 0.12, attack: 0.002, release: 0.25 })
    noise(d, { at: t + 0.18, freq: 1800, to: 40, level: 0.6, attack: 0.02, hold: 0.4, release: 5, wet: 0.6 })
    tone(d, { at: t + 0.18, freq: 80, to: 24, slideTime: 2.5, level: 0.6, attack: 0.02, hold: 0.8, release: 4, wet: 0.3 })
  },
  battleWon: (d: Desk, t: number) => {
    ;['D4', 'F4', 'A4', 'D5'].forEach((n, i) => tone(d, { at: t + i * 0.11, freq: hz(n), level: 0.085, attack: 0.015, hold: i === 3 ? 0.4 : 0.04, release: i === 3 ? 0.9 : 0.25, type: 'sawtooth', cutoff: 1900, detune: 5, wet: 0.4 }))
    drum(d, { at: t + 0.33, level: 0.35, wet: 0.4 })
  },
  battleLost: (d: Desk, t: number) => {
    ;['A3', 'F3', 'D3'].forEach((n, i) => tone(d, { at: t + i * 0.24, freq: hz(n), level: 0.1, attack: 0.03, hold: 0.1, release: 0.8, type: 'sawtooth', cutoff: 800, detune: 6, wet: 0.5 }))
    drum(d, { at: t + 0.48, level: 0.3, freq: 45, release: 1.1, wet: 0.5 })
  },
  victory: (d: Desk, t: number) => {
    const chord = (at: number, notes: string[], hold: number) => notes.forEach((n) => tone(d, { at, freq: hz(n), level: 0.06, attack: 0.03, hold, release: 1.4, type: 'sawtooth', cutoff: 2300, detune: 7, wet: 0.5 }))
    chord(t, ['D3', 'A3', 'D4', 'F#4'], 0.25)
    chord(t + 0.42, ['G3', 'B3', 'D4', 'G4'], 0.25)
    chord(t + 0.84, ['A3', 'C#4', 'E4', 'A4'], 0.3)
    chord(t + 1.35, ['D3', 'A3', 'D4', 'F#4', 'A4', 'D5'], 2)
    for (const at of [0, 0.42, 0.84, 1.35, 1.6, 1.85]) drum(d, { at: t + at, level: 0.42, freq: 55, release: 0.9, wet: 0.5 })
    ;['D6', 'F#6', 'A6', 'D6'].forEach((n, i) => bell(d, { at: t + 1.4 + i * 0.16, freq: hz(n), level: 0.05, release: 2, wet: 0.7 }))
  },
  defeat: (d: Desk, t: number) => {
    ;[['D4', 'F4', 'A4'], ['Bb3', 'D4', 'F4'], ['G3', 'Bb3', 'D4'], ['D3', 'A3', 'D4']].forEach((c, i) => c.forEach((n) => tone(d, { at: t + i * 0.85, freq: hz(n), level: 0.08, attack: 0.15, hold: i === 3 ? 1.4 : 0.4, release: 1.4, type: 'sawtooth', cutoff: 700, detune: 7, wet: 0.6 })))
    drum(d, { at: t + 2.55, level: 0.45, freq: 42, release: 2, wet: 0.6 })
  },
} satisfies Record<string, (d: Desk, t: number, strength?: number) => void>

export type SfxName = keyof typeof SFX

/** The least time between two of the same, in seconds, so a busy month is not a wall of noise. */
export const SFX_GAP: Partial<Record<SfxName, number>> = { click: 0.04, order: 0.08, success: 0.25, error: 0.25, notice: 0.8, alarm: 4, blast: 0.09, intercept: 0.12, launch: 0.2, war: 2, peace: 2, turn: 0.5, nuke: 1.5 }
