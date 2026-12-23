import { useEffect, type MutableRefObject } from 'react'
import type { GlobeMethods } from 'react-globe.gl'
import { isLive } from '../../engine/calendar'
import { useGame } from '../../store'
import { useFx } from '../globeBridge'

/**
 * The globe is most of the work the game asks of a computer, and most of the time nothing on it moves: the player is reading a desk or
 * thinking about a month. So a still globe is drawn a few times a second instead of on every frame. Any touch, any change and anything
 * that really moves brings full speed back on the very next frame, and a cause nobody thought of is at most a third of a second late.
 */
export const IDLE = {
  /** Full speed for this long after the last sign of life. */
  linger: 1200,
  /** Between frames when only the slow dashes along supply lines and patrols move. */
  dashes: 66,
  /** Between frames when nothing moves. */
  still: 330,
}

export interface FrameGate {
  /** Something happened: draw every frame for a while. */
  wake(): void
  /** Whether to draw this frame. `busy`: something is moving fast. `dashes`: something is moving slowly. */
  draw(now: number, busy: boolean, dashes: boolean): boolean
}

export function createFrameGate(clock: () => number): FrameGate {
  let awake = clock()
  let drawn = -Infinity
  return {
    wake() {
      awake = clock()
    },
    draw(now, busy, dashes) {
      if (!busy && now - awake > IDLE.linger && now - drawn < (dashes ? IDLE.dashes : IDLE.still) - 4) return false
      drawn = now
      return true
    },
  }
}

const gate = createFrameGate(() => performance.now())
const INPUT = ['pointerdown', 'pointermove', 'wheel', 'touchmove', 'keydown', 'resize', 'focus'] as const

/** Puts the gate between the globe and the graphics card. `motion` says what is on the globe now: rings and flights (fast), dashes along lines (slow). */
export function useIdleGlobe(ref: MutableRefObject<GlobeMethods | undefined>, motion: MutableRefObject<{ fast: boolean; slow: boolean }>) {
  // Whatever made the globe render again (a selection, a new month, new colors) is a reason to draw it.
  useEffect(() => {
    gate.wake()
  })
  useEffect(() => {
    const api = ref.current
    if (!api) return
    const composer = api.postProcessingComposer()
    const controls = api.controls()
    const render = composer.render
    const busy = () => {
      const fx = useFx.getState()
      const st = useGame.getState()
      return motion.current.fast || fx.battles.length > 0 || st.fxQueue.length > 0 || (!!st.game && isLive(st.game) && (st.running || !!st.online))
    }
    composer.render = function (this: typeof composer, ...args: Parameters<typeof render>) {
      if (gate.draw(performance.now(), busy(), motion.current.slow)) render.apply(this, args)
    }
    const wake = () => gate.wake()
    controls.addEventListener('change', wake)
    for (const type of INPUT) window.addEventListener(type, wake, { passive: true })
    document.addEventListener('visibilitychange', wake)
    return () => {
      composer.render = render
      controls.removeEventListener('change', wake)
      for (const type of INPUT) window.removeEventListener(type, wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [ref, motion])
}
