import { describe, expect, it } from 'vitest'
import { createInitialState } from '../data/startingNations'
import { getWorld } from '../map/world'
import type { Toast } from '../store'
import { soundsFor } from '../ui/useAudio'
import { defaultAudio, gameAudio, sanitizeAudio } from './audio'
import { BAR, createConductor, SCORE, type Mood } from './music'
import { hz } from './voices'

describe('sound settings', () => {
  it('keeps what makes sense and puts back the rest', () => {
    expect(sanitizeAudio(undefined)).toEqual(defaultAudio())
    expect(sanitizeAudio({ master: 3, music: -1, effects: 'loud', muted: true })).toEqual({ master: 1, music: 0, effects: defaultAudio().effects, muted: true })
    expect(sanitizeAudio({ master: NaN }).master).toBe(defaultAudio().master)
  })

  it('does nothing, and breaks nothing, where there is no audio', () => {
    gameAudio.unlock()
    gameAudio.play('nuke')
    gameAudio.mood('war')
    gameAudio.visibility(true)
    expect(gameAudio.state.ready).toBe(false)
  })
})

describe('the score', () => {
  it('knows its notes', () => {
    expect(hz('A4')).toBeCloseTo(440)
    expect(hz('C4')).toBeCloseTo(261.63, 1)
    expect(hz('Bb1')).toBeCloseTo(58.27, 1)
    expect(() => hz('H2')).toThrow()
    for (const { progressions } of Object.values(SCORE)) for (const p of progressions) for (const c of p) for (const n of [c.bass, ...c.pad, ...c.lead]) expect(hz(n)).toBeGreaterThan(30)
  })

  it('writes only what is due, without gaps', () => {
    const starts: number[] = []
    const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }
    const node = (): unknown => ({ connect: (n: unknown) => n, gain: param, frequency: param, detune: param, pan: param, Q: param, start: (t: number) => starts.push(t), stop() {} })
    const ctx = { sampleRate: 100, createGain: node, createOscillator: node, createBiquadFilter: node, createStereoPanner: node, createBufferSource: node, createBuffer: () => ({ getChannelData: () => new Float32Array(200) }) }
    for (const mood of ['menu', 'peace', 'war'] as Mood[]) {
      starts.length = 0
      const c = createConductor(mood, () => 0.3)
      c.start(10)
      for (let until = 11; until < 40; until += 0.4) c.play({ ctx, out: {}, room: {} } as never, until)
      const bar = SCORE[mood].beat * BAR
      for (let t = 10; t < 38; t += bar) expect(starts.some((s) => Math.abs(s - t) < 1e-6)).toBe(true)
      expect(Math.min(...starts)).toBeGreaterThanOrEqual(10)
    }
  })
})

describe('what happens is heard', () => {
  const game = () => createInitialState(getWorld().map, { playerRegionId: 'mexico', seed: 1, difficulty: 'normal' })
  const st = (g = game(), more: object = {}) => ({ game: g, orders: [], undoStack: [], toasts: [], fxQueue: [], ...more }) as Parameters<typeof soundsFor>[0]
  const toast = (id: number, tone: Toast['tone']): Toast => ({ id, tone, text: '' })

  it('a new month, a war, a peace, an order and its undo', () => {
    const a = game()
    const month = { ...a, turn: 2 }
    const war = { ...a, wars: ['guatemala|mexico'] }
    expect(soundsFor(st(month), st(a))).toEqual(['turn'])
    expect(soundsFor(st(war), st(a))).toEqual(['war'])
    expect(soundsFor(st(a), st(war))).toEqual(['peace'])
    expect(soundsFor(st({ ...a, wars: ['france|germany'] }), st(a))).toEqual([])
    expect(soundsFor(st({ ...a }, { undoStack: [{ game: a, label: '' }] }), st(a))).toEqual(['order'])
    expect(soundsFor(st({ ...a }), st(a, { undoStack: [{ game: a, label: '' }] }))).toEqual(['undo'])
  })

  it('good and bad news once each', () => {
    const a = game()
    expect(soundsFor(st(a, { toasts: [toast(1, 'error')] }), st(a))).toEqual(['error'])
    expect(soundsFor(st(a, { toasts: [toast(1, 'success')] }), st(a, { toasts: [toast(1, 'success'), toast(2, 'info')] }))).toEqual([])
  })

  it('the end waits for the last battle, and says who won', () => {
    const a = game()
    const won = { ...a, outcome: 'victory' as const, winner: 'mexico' }
    expect(soundsFor(st(won, { fxQueue: [{}] }), st(a))).not.toContain('victory')
    expect(soundsFor(st(won), st(won, { fxQueue: [{}] }))).toEqual(['victory'])
    expect(soundsFor(st(won), st(won))).toEqual([])
    expect(soundsFor(st({ ...a, outcome: 'defeat' as const }), st(a))).toEqual(['defeat'])
    expect(soundsFor(st({ ...won, winner: 'france' }), st(a))).toEqual(['defeat'])
  })

  it('opening another game is silent', () => {
    expect(soundsFor(st({ ...game(), seed: 99, turn: 30, wars: ['guatemala|mexico'] }), st())).toEqual([])
  })
})
