import { describe, expect, it } from 'vitest'
import { short } from './globe/presenceLayer'
import { fmt, signed } from './hooks'

describe('numbers and names as the player reads them', () => {
  it('a change that rounds away is zero, never minus zero', () => {
    expect(signed(-0.04)).toBe('+0.0')
    expect(signed(-0)).toBe('+0.0')
    expect(fmt(-0.3)).toBe('0')
    expect(signed(-1.2)).toBe('-1.2')
    expect(signed(3, 0)).toBe('+3')
    expect(fmt(12345)).toBe('12.3k')
    expect(signed(-12345)).toBe('-12.3k')
  })
  it('a long name on a badge reads as a name', () => {
    expect(short('United States of America')).toBe('USA')
    expect(short('Germany')).toBe('Germany')
    expect(short('Trinidad and Tobago')).toBe('Trinidad')
    expect(short('Turkmenistan')).toBe('Turkmenistan')
    expect(short('Central African Rep.')).not.toMatch(/\.$/)
  })
})
