import { describe, expect, it } from 'vitest'
import { crowdedOut } from './declutter'

const tag = (left: number, rank: number, top = 0) => ({ left, top, right: left + 50, bottom: top + 18, rank })

describe('tags on the globe', () => {
  it('keeps the most important of any that collide', () => {
    expect([...crowdedOut([tag(0, 10), tag(20, 50), tag(200, 1)])]).toEqual([0])
  })
  it('a tag hidden by another does not push a third away', () => {
    // 0 hides 1; 1 would have hidden 2, but it is gone.
    expect([...crowdedOut([tag(0, 9), tag(40, 5), tag(80, 1)])]).toEqual([1])
  })
  it('is steady for equals, and leaves tags with room alone', () => {
    expect([...crowdedOut([tag(0, 5), tag(10, 5)])]).toEqual([1])
    expect(crowdedOut([tag(0, 5), tag(0, 5, 40), tag(80, 5)]).size).toBe(0)
  })
})
