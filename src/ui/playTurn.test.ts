import { describe, expect, it } from 'vitest'
import { useGame } from '../store'

describe('the Next turn button', () => {
  it('says the month is being played before it starts, and a double press plays one month', async () => {
    useGame.getState().newGame({ playerRegionId: 'germany', seed: 1, difficulty: 'normal' })
    const before = useGame.getState().game!.turn
    useGame.getState().playTurn()
    useGame.getState().playTurn()
    expect(useGame.getState().resolving).toBe(true)
    expect(useGame.getState().game!.turn).toBe(before)
    // An order given in that instant still counts.
    useGame.getState().issueOrder({ type: 'build', nationId: 'germany', regionId: 'germany', building: 'farm' })
    await new Promise((r) => setTimeout(r, 250))
    expect(useGame.getState().resolving).toBe(false)
    expect(useGame.getState().game!.turn).toBe(before + 1)
  })
})
