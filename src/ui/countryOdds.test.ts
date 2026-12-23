import { describe, expect, it } from 'vitest'
import { createInitialState } from '../data/startingNations'
import { attackPool } from '../engine/deploy'
import { forecastMemo } from '../engine/forecast'
import { getWorld } from '../map/world'
import { choiceForecast, choicePlan, choiceUnits } from './attackChoices'
import { confirmFor } from './confirmRules'

describe('what the country card says about a war', () => {
  const { map } = getWorld()

  it('gives exactly the odds the War Room opens with, in both kinds of game', () => {
    for (const mode of ['turns', 'live'] as const) {
      const g = createInitialState(map, { playerRegionId: 'mexico', seed: 4, difficulty: 'normal', mode })
      g.wars.push(['mexico', 'guatemala'].sort().join('|'))
      const pool = attackPool(g, 'mexico', [], mode === 'live')
      const coastal = map.regions.guatemala.coastal
      for (const c of ['main', 'allin'] as const) {
        const card = choiceForecast(g, map, 'mexico', 'guatemala', 'assault', pool, c, coastal)!
        const room = forecastMemo(g, map, 'mexico', choicePlan('guatemala', 'assault', choiceUnits(pool, c, coastal)))!
        expect(card.winChance).toBe(room.winChance)
      }
    }
  })

  it('says how long a declaration of war can be taken back', () => {
    const ask = (mode: 'turns' | 'live', multiplayer = false) => confirmFor({ ...createInitialState(map, { playerRegionId: 'mexico', seed: 4, difficulty: 'normal', mode }), multiplayer }, map, { type: 'declareWar', nationId: 'mexico', target: 'guatemala' })!.text
    expect(ask('turns')).toMatch(/Undo until you fight a battle or the month ends/)
    expect(ask('live')).toMatch(/Undo until the next day begins/)
    expect(ask('turns', true)).not.toMatch(/Undo/)
  })
})
