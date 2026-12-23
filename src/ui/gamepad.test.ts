import { describe, expect, it } from 'vitest'
import { createRepeat, DEAD, direction, nextBox, PAD, stick } from './gamepad'

const box = (left: number, top: number, w = 100, h = 30) => ({ left, top, right: left + w, bottom: top + h })
const pad = (axes: number[], down: number[] = []) => ({ axes, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: down.includes(i) })) })

describe('a controller', () => {
  it('ignores a resting thumb and reaches full push', () => {
    expect(stick(DEAD - 0.01)).toBe(0)
    expect(stick(undefined)).toBe(0)
    expect(stick(1)).toBe(1)
    expect(stick(-1)).toBe(-1)
    expect(stick(0.5)).toBeLessThan(0.15)
  })

  it('reads a direction from the D-pad or the stick', () => {
    expect(direction(pad([0, 0], [PAD.left]))).toBe('left')
    expect(direction(pad([0.9, 0.2]))).toBe('right')
    expect(direction(pad([0.1, -0.9]))).toBe('up')
    expect(direction(pad([0.3, 0.3]))).toBeNull()
  })

  it('repeats a held direction after a pause', () => {
    const r = createRepeat(400, 100)
    const hits = []
    for (let t = 0; t <= 800; t += 20) if (r('down', t)) hits.push(t)
    expect(hits[0]).toBe(0)
    expect(hits[1]).toBe(400)
    expect(hits[2]).toBe(500)
    expect(r(null, 820)).toBeNull()
    expect(r('down', 840)).toBe('down')
  })

  it('moves to what is next in that direction, not to what is merely close', () => {
    const list = [box(0, 40), box(0, 80), box(110, 0), box(300, 40)]
    const from = box(0, 0)
    expect(nextBox(from, list, 'down')).toBe(0)
    expect(nextBox(from, list, 'right')).toBe(2)
    expect(nextBox(from, list, 'up')).toBe(-1)
    expect(nextBox(from, list, 'left')).toBe(-1)
    // A tall panel beside a column of buttons is reached sideways, not by going down past them.
    expect(nextBox(list[0], [box(0, 0), box(0, 80), box(400, 0, 200, 600)], 'down')).toBe(1)
  })
})
