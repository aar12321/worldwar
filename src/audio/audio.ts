import { createConductor, type Conductor, type Mood } from './music'
import { SFX, SFX_GAP, type SfxName } from './sfx'
import { roomImpulse, type Desk } from './voices'

/** How loud things are, 0 to 1. Kept in the settings. */
export interface AudioPrefs {
  master: number
  music: number
  effects: number
  muted: boolean
}

export const defaultAudio = (): AudioPrefs => ({ master: 0.8, music: 0.5, effects: 0.7, muted: false })

export function sanitizeAudio(raw: unknown): AudioPrefs {
  const d = defaultAudio()
  if (typeof raw !== 'object' || raw === null) return d
  const r = raw as Record<string, unknown>
  const level = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback)
  return { master: level(r.master, d.master), music: level(r.music, d.music), effects: level(r.effects, d.effects), muted: r.muted === true }
}

/** Ears hear in ratios, so half way along a slider should sound half as loud. */
export const loudness = (v: number): number => v * v

export interface Mixer {
  sfx: Desk
  music: Desk
  /** The music's own fader, for changing mood and ducking under a big moment. */
  musicFade: GainNode
  set(p: AudioPrefs, glide?: number): void
}

/** The wiring from the instruments to the speakers. Works on any audio context, so the tests can render to memory. */
export function createMixer(ctx: BaseAudioContext, prefs: AudioPrefs): Mixer {
  const master = ctx.createGain()
  // Many explosions at once are squeezed instead of cracking the speakers.
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.knee.value = 10
  limiter.ratio.value = 12
  limiter.attack.value = 0.003
  limiter.release.value = 0.2
  master.connect(limiter).connect(ctx.destination)
  const impulse = roomImpulse(ctx, 2.8)
  const bus = (): { desk: Desk; level: GainNode; fade: GainNode } => {
    const level = ctx.createGain()
    const fade = ctx.createGain()
    const room = ctx.createConvolver()
    room.buffer = impulse
    const back = ctx.createGain()
    back.gain.value = 0.55
    room.connect(back).connect(fade)
    fade.connect(level).connect(master)
    return { desk: { ctx, out: fade, room }, level, fade }
  }
  const sfx = bus()
  const music = bus()
  const mixer: Mixer = {
    sfx: sfx.desk,
    music: music.desk,
    musicFade: music.fade,
    set(p, glide = 0.05) {
      const t = ctx.currentTime
      master.gain.setTargetAtTime(p.muted ? 0 : loudness(p.master), t, glide)
      sfx.level.gain.setTargetAtTime(loudness(p.effects) * 1.6, t, glide)
      music.level.gain.setTargetAtTime(loudness(p.music) * 1.6, t, glide)
    },
  }
  master.gain.value = prefs.muted ? 0 : loudness(prefs.master)
  sfx.level.gain.value = loudness(prefs.effects) * 1.6
  music.level.gain.value = loudness(prefs.music) * 1.6
  return mixer
}

/** How far ahead music is written down, and how often. */
const AHEAD = 1.5
const TICK_MS = 400

/**
 * The game's sound. A browser only lets a page make noise once the player has touched it, so nothing is built until `unlock` is called from a
 * click or a key. Every call before that, or where there is no audio at all, does nothing.
 */
class GameAudio {
  private ctx: AudioContext | null = null
  private mixer: Mixer | null = null
  private prefs: AudioPrefs = defaultAudio()
  private conductor: Conductor = createConductor('menu')
  private timer: ReturnType<typeof setInterval> | null = null
  private last = new Map<SfxName, number>()
  private wanted: Mood = 'menu'
  private broken = false

  /** Call from a real click, tap or key press. Safe to call every time. */
  unlock() {
    if (this.broken || this.silent) return
    if (!this.ctx) {
      const Ctor = typeof window === 'undefined' ? undefined : window.AudioContext
      if (!Ctor) return
      try {
        this.ctx = new Ctor({ latencyHint: 'interactive' })
        this.mixer = createMixer(this.ctx, this.prefs)
      } catch {
        // No sound device, or the browser refuses: the game is played in silence.
        this.broken = true
        return
      }
      this.conductor.mood = this.wanted
      this.conductor.start(this.ctx.currentTime + 0.4)
      this.timer = setInterval(() => this.tick(), TICK_MS)
      this.tick()
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume().catch(() => {})
  }

  private get silent() {
    return this.prefs.muted || this.prefs.master === 0
  }

  private tick() {
    const { ctx, mixer } = this
    if (!ctx || !mixer || ctx.state !== 'running') return
    if (this.prefs.music === 0 || this.silent) {
      // Nothing to hear, so nothing is written; it picks up from here when turned up again.
      this.conductor.start(ctx.currentTime + 0.3)
      return
    }
    this.conductor.play(mixer.music, ctx.currentTime + AHEAD)
  }

  configure(p: AudioPrefs) {
    this.prefs = p
    this.mixer?.set(p)
    if (this.ctx) {
      if (this.silent) void this.ctx.suspend().catch(() => {})
      else this.unlock()
    }
  }

  /** Quiet while the tab is hidden, and back when it returns. */
  visibility(hidden: boolean) {
    if (!this.ctx) return
    if (hidden) void this.ctx.suspend().catch(() => {})
    else if (!this.silent) void this.ctx.resume().catch(() => {})
  }

  /** Changes what the music is about: the old piece fades, the new one starts. */
  mood(m: Mood) {
    if (m === this.wanted) return
    this.wanted = m
    const { ctx, mixer } = this
    if (!ctx || !mixer) return
    const g = mixer.musicFade.gain
    const t = ctx.currentTime
    g.cancelScheduledValues(t)
    g.setTargetAtTime(0, t, 0.6)
    setTimeout(() => {
      if (this.wanted !== m) return
      this.conductor.mood = m
      this.conductor.start(ctx.currentTime + 0.1)
      g.cancelScheduledValues(ctx.currentTime)
      g.setTargetAtTime(1, ctx.currentTime, 0.8)
      this.tick()
    }, 2600)
  }

  play(name: SfxName, strength?: number, delay = 0) {
    const { ctx, mixer } = this
    if (!ctx || !mixer || ctx.state !== 'running' || this.prefs.effects === 0 || this.silent) return
    const at = ctx.currentTime + 0.005 + delay
    const before = this.last.get(name)
    if (before !== undefined && at - before < (SFX_GAP[name] ?? 0.05)) return
    this.last.set(name, at)
    SFX[name](mixer.sfx, at, strength)
    // The music steps back for the biggest moments.
    if (name === 'victory' || name === 'defeat' || name === 'nuke' || name === 'war') {
      const g = mixer.musicFade.gain
      g.cancelScheduledValues(ctx.currentTime)
      g.setTargetAtTime(0.15, ctx.currentTime, 0.1)
      g.setTargetAtTime(1, ctx.currentTime + (name === 'war' ? 2.5 : 5), 1.2)
    }
  }

  /** For the tests and the settings screen: what it is doing. */
  get state() {
    return { ready: !!this.ctx, running: this.ctx?.state === 'running', mood: this.wanted, writing: this.timer !== null }
  }
}

export const gameAudio = new GameAudio()
