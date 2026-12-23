/**
 * The instruments. Every sound in the game is made here from oscillators and filtered noise while the game runs: there are no recordings,
 * so there is nothing to download and nothing borrowed. Each voice schedules itself at an exact time and frees itself when it ends.
 */

export interface Desk {
  ctx: BaseAudioContext
  /** Where a voice plays: straight out, and a send into the room's echo. */
  out: AudioNode
  room: AudioNode
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()

/** Two seconds of white noise, made once for each context. */
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ctx)
  if (!buf) {
    buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = buf.getChannelData(0)
    // A fixed sequence, so a sound is the same sound every time it plays.
    let x = 22222
    for (let i = 0; i < d.length; i++) {
      x = (x * 16807) % 2147483647
      d[i] = (x / 2147483647) * 2 - 1
    }
    noiseCache.set(ctx, buf)
  }
  return buf
}

/** The echo of a large hall: noise that dies away, a little different on each side. */
export function roomImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, n, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c)
    let x = 1111 + c * 7919
    let low = 0
    for (let i = 0; i < n; i++) {
      x = (x * 16807) % 2147483647
      const white = (x / 2147483647) * 2 - 1
      const t = i / n
      // Highs die first, as they do in a real room.
      const a = 0.75 - 0.6 * t
      low += (white - low) * a
      d[i] = low * Math.pow(1 - t, 2.6)
    }
  }
  return buf
}

interface Env {
  at: number
  /** Loudness at the peak. */
  level: number
  attack: number
  /** How long it stays before it dies away. */
  hold?: number
  release: number
}

function envelope(ctx: BaseAudioContext, e: Env): { gain: GainNode; end: number } {
  const gain = ctx.createGain()
  const g = gain.gain
  const top = e.at + e.attack
  const off = top + (e.hold ?? 0)
  const end = off + e.release
  g.setValueAtTime(0.0001, e.at)
  g.exponentialRampToValueAtTime(Math.max(0.0002, e.level), top)
  if (e.hold) g.setValueAtTime(Math.max(0.0002, e.level), off)
  g.exponentialRampToValueAtTime(0.0001, end)
  return { gain, end: end + 0.02 }
}

function send(desk: Desk, node: AudioNode, wet: number) {
  node.connect(desk.out)
  if (wet <= 0) return
  const s = desk.ctx.createGain()
  s.gain.value = wet
  node.connect(s).connect(desk.room)
}

export interface ToneOpts extends Env {
  freq: number
  /** Slides to this pitch over `slideTime`. */
  to?: number
  slideTime?: number
  type?: OscillatorType
  /** Low-pass cutoff in Hz. */
  cutoff?: number
  /** A second oscillator this many cents away, for width. */
  detune?: number
  wet?: number
  pan?: number
}

export function tone(desk: Desk, o: ToneOpts) {
  const { ctx } = desk
  const { gain, end } = envelope(ctx, o)
  const filter = o.cutoff ? ctx.createBiquadFilter() : null
  if (filter) {
    filter.type = 'lowpass'
    filter.frequency.value = o.cutoff!
    filter.connect(gain)
  }
  const into: AudioNode = filter ?? gain
  for (const cents of o.detune ? [-o.detune, o.detune] : [0]) {
    const osc = ctx.createOscillator()
    osc.type = o.type ?? 'sine'
    osc.detune.value = cents
    osc.frequency.setValueAtTime(o.freq, o.at)
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, o.at + (o.slideTime ?? o.attack + o.release))
    osc.connect(into)
    osc.start(o.at)
    osc.stop(end)
  }
  let last: AudioNode = gain
  if (o.pan) {
    const p = ctx.createStereoPanner()
    p.pan.value = o.pan
    gain.connect(p)
    last = p
  }
  send(desk, last, o.wet ?? 0)
}

export interface NoiseOpts extends Env {
  type?: BiquadFilterType
  freq: number
  to?: number
  q?: number
  wet?: number
}

export function noise(desk: Desk, o: NoiseOpts) {
  const { ctx } = desk
  const { gain, end } = envelope(ctx, o)
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx)
  src.loop = true
  const f = ctx.createBiquadFilter()
  f.type = o.type ?? 'lowpass'
  f.Q.value = o.q ?? 0.7
  f.frequency.setValueAtTime(o.freq, o.at)
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, end)
  src.connect(f).connect(gain)
  src.start(o.at)
  src.stop(end)
  send(desk, gain, o.wet ?? 0)
}

/** A struck bell or glass: one tone bending another. */
export function bell(desk: Desk, o: { at: number; freq: number; level: number; release: number; ratio?: number; depth?: number; wet?: number; pan?: number }) {
  const { ctx } = desk
  const { gain, end } = envelope(ctx, { at: o.at, level: o.level, attack: 0.004, release: o.release })
  const car = ctx.createOscillator()
  const mod = ctx.createOscillator()
  const amt = ctx.createGain()
  car.frequency.value = o.freq
  mod.frequency.value = o.freq * (o.ratio ?? 2.01)
  amt.gain.setValueAtTime(o.freq * (o.depth ?? 1.2), o.at)
  amt.gain.exponentialRampToValueAtTime(1, o.at + o.release * 0.5)
  mod.connect(amt).connect(car.frequency)
  car.connect(gain)
  for (const n of [car, mod]) {
    n.start(o.at)
    n.stop(end)
  }
  const p = ctx.createStereoPanner()
  p.pan.value = o.pan ?? 0
  gain.connect(p)
  send(desk, p, o.wet ?? 0.5)
}

/** A deep drum: a falling tone with a soft slap on the front. */
export function drum(desk: Desk, o: { at: number; level: number; freq?: number; release?: number; wet?: number }) {
  const f = o.freq ?? 70
  tone(desk, { at: o.at, freq: f * 2.1, to: f, slideTime: 0.09, level: o.level, attack: 0.003, release: o.release ?? 0.55, wet: o.wet ?? 0.25 })
  noise(desk, { at: o.at, freq: 900, to: 200, level: o.level * 0.35, attack: 0.002, release: 0.09, wet: (o.wet ?? 0.25) * 0.6 })
}

/** Notes by name: A4 is 440 Hz. */
export function hz(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name)
  if (!m) throw new Error(`not a note: ${name}`)
  const step = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)
  return 440 * 2 ** ((step - 9) / 12 + Number(m[3]) - 4)
}
