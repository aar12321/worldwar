import { describe, expect, it } from 'vitest'
import { createFrameGate, IDLE } from './idle'

/** Runs the gate at 60 frames a second and counts the frames it lets through. */
function run(seconds: number, busy: boolean, dashes: boolean, wakeAt?: number) {
  let t = 0
  const gate = createFrameGate(() => t)
  let drawn = 0
  const at: number[] = []
  for (; t < seconds * 1000; t += 1000 / 60) {
    if (wakeAt !== undefined && Math.abs(t - wakeAt) < 9) gate.wake()
    if (gate.draw(t, busy, dashes)) {
      drawn++
      at.push(t)
    }
  }
  return { drawn, at }
}

describe('the idle globe', () => {
  it('draws every frame while something moves', () => {
    expect(run(5, true, false).drawn).toBe(300)
  })
  it('rests when nothing does: full speed at first, then a few frames a second', () => {
    const { at } = run(11.2, false, false)
    const later = at.filter((t) => t > IDLE.linger)
    expect(at.filter((t) => t <= IDLE.linger).length).toBeGreaterThan(70)
    expect(later.length).toBeGreaterThan(25)
    expect(later.length).toBeLessThan(35)
  })
  it('keeps slow dashes moving at a quarter speed', () => {
    const later = run(11.2, false, true).at.filter((t) => t > IDLE.linger)
    expect(later.length).toBeGreaterThan(120)
    expect(later.length).toBeLessThan(170)
  })
  it('is back at full speed on the frame after a touch', () => {
    const { at } = run(8, false, false, 5000)
    expect(at.filter((t) => t > 5010 && t < 6000).length).toBeGreaterThan(56)
  })
})
