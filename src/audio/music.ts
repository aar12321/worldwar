import { bell, drum, hz, tone, type Desk } from './voices'

/**
 * The score. It is written as it plays: a slow run of chords for each mood, with a melody drawn from the chord and rests between phrases, so
 * a long evening never hears the same loop twice. Peace is open and patient; war keeps the key but brings the drums and a low pulse.
 */

export type Mood = 'menu' | 'peace' | 'war'

interface Chord {
  bass: string
  pad: string[]
  /** Notes a melody may use over it. */
  lead: string[]
}

const DM: Chord = { bass: 'D2', pad: ['A3', 'D4', 'F4'], lead: ['D5', 'F5', 'A5', 'E5'] }
const BB: Chord = { bass: 'Bb1', pad: ['Bb3', 'D4', 'F4'], lead: ['D5', 'F5', 'Bb5', 'C5'] }
const F: Chord = { bass: 'F2', pad: ['A3', 'C4', 'F4'], lead: ['C5', 'F5', 'A5', 'G5'] }
const C: Chord = { bass: 'C2', pad: ['G3', 'C4', 'E4'], lead: ['E5', 'G5', 'C5', 'D5'] }
const GM: Chord = { bass: 'G1', pad: ['Bb3', 'D4', 'G4'], lead: ['D5', 'G5', 'Bb5', 'A5'] }
const AM: Chord = { bass: 'A1', pad: ['A3', 'C4', 'E4'], lead: ['C5', 'E5', 'A5', 'G5'] }
const A7: Chord = { bass: 'A1', pad: ['A3', 'C#4', 'G4'], lead: ['E5', 'G5', 'C#5', 'A5'] }

export const SCORE: Record<Mood, { beat: number; progressions: Chord[][] }> = {
  menu: { beat: 0.95, progressions: [[DM, BB, F, C]] },
  peace: { beat: 0.88, progressions: [[DM, F, C, GM], [BB, F, GM, AM], [F, C, DM, BB], [GM, DM, BB, C]] },
  war: { beat: 0.62, progressions: [[DM, DM, BB, A7], [DM, GM, BB, A7], [GM, DM, BB, AM]] },
}

/** Beats each chord lasts. */
export const BAR = 8

export interface Conductor {
  mood: Mood
  /** Schedules everything that starts before `until`. Called a little ahead of time, over and over. */
  play(desk: Desk, until: number): void
  /** Starts again from this time, with a new phrase. */
  start(at: number): void
}

export function createConductor(mood: Mood, random: () => number = Math.random): Conductor {
  let next = 0
  let bar = 0
  let phrase = 0
  let current = mood
  let line: Chord[] = SCORE[mood].progressions[0]
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length) % list.length]

  function schedule(d: Desk, t: number) {
    const { beat, progressions } = SCORE[current]
    if (bar === 0) line = pick(progressions)
    const c = line[bar]
    const length = beat * BAR
    const war = current === 'war'
    // Every fourth phrase of peace leaves the pad alone, so the music can breathe.
    const quiet = current !== 'war' && phrase % 4 === 3

    c.pad.forEach((n, i) => tone(d, { at: t, freq: hz(n), level: war ? 0.045 : 0.055, attack: beat * 2.2, hold: length - beat * 3, release: beat * 3, type: 'sawtooth', cutoff: war ? 850 : 1150, detune: 6 + i, wet: 0.5, pan: (i - 1) * 0.35 }))
    tone(d, { at: t, freq: hz(c.bass), level: 0.07, attack: 0.25, hold: length * 0.55, release: length * 0.35, type: 'triangle', cutoff: 420, wet: 0.1 })

    if (war) {
      const low = hz(c.bass) * 2
      for (let i = 0; i < BAR * 2; i++) {
        // A low string pulse, leaning on the first of every four.
        tone(d, { at: t + (i * beat) / 2, freq: i % 8 === 6 ? low * 1.5 : low, level: i % 4 === 0 ? 0.07 : 0.045, attack: 0.012, release: 0.16, type: 'sawtooth', cutoff: 540, wet: 0.2 })
      }
      for (const b of [0, 1.5, 3, 4, 5.5, 6, 7]) if (b === 0 || b === 4 || random() < 0.72) drum(d, { at: t + b * beat, level: b === 0 ? 0.26 : 0.15, freq: b % 4 === 0 ? 48 : 64, release: 0.5, wet: 0.45 })
      if (phrase % 2 === 1) tone(d, { at: t + beat * 2, freq: hz(pick(c.lead)) / 2, level: 0.045, attack: beat, hold: beat * 2, release: beat * 2, type: 'sawtooth', cutoff: 1000, detune: 8, wet: 0.55 })
    } else if (!quiet) {
      // A few notes from the chord, more often on the beat than off it, sometimes none.
      let last = ''
      for (let b = 0; b < BAR; b++) {
        if (random() > (b % 2 === 0 ? 0.5 : 0.22)) continue
        const n = pick(c.lead.filter((x) => x !== last))
        last = n
        bell(d, { at: t + b * beat + random() * 0.03, freq: hz(n), level: 0.055 + random() * 0.02, release: 2.6, ratio: 2, depth: 0.5, wet: 0.75, pan: random() * 0.9 - 0.45 })
      }
      if (current === 'peace' && phrase % 3 === 1) c.pad.forEach((n, i) => tone(d, { at: t + beat * (4 + i), freq: hz(n), level: 0.035, attack: 0.02, release: beat * 2, type: 'triangle', cutoff: 1400, wet: 0.5 }))
    }
    bar++
    if (bar === line.length) {
      bar = 0
      phrase++
    }
    return length
  }

  return {
    get mood() {
      return current
    },
    set mood(m: Mood) {
      if (m === current) return
      current = m
      bar = 0
      phrase = 0
    },
    start(at) {
      next = at
      bar = 0
      phrase = 0
    },
    play(desk, until) {
      while (next < until) next += schedule(desk, next)
    },
  }
}
