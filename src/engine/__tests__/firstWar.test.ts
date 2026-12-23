import { describe, expect, it } from 'vitest'
import { createInitialState } from '../../data/startingNations'
import { getWorld } from '../../map/world'
import { presetUnits } from '../commander'
import { attackPool } from '../deploy'
import { computeEconomy } from '../economy'
import { applyEventChoice } from '../events'
import { firstWarStep } from '../firstSteps'
import { validateOrder } from '../orders'
import { applyOrderNow, resolveTurn } from '../resolveTurn'
import type { NationId, Order } from '../types'

const world = getWorld().map

/** A beginner who trains what they can afford and otherwise does exactly what the First steps say. Returns the month they took a country, or null. */
function followTheGuide(id: NationId, months: number): number | null {
  let s = createInitialState(world, { playerRegionId: id, seed: 3, difficulty: 'normal' })
  for (let month = 1; month <= months; month++) {
    const pending: Order[] = []
    const now = (o: Order) => {
      if (validateOrder(s, world, o, pending) !== null) return
      s = structuredClone(s)
      applyOrderNow(s, world, o)
    }
    const doStep = () => {
      const reached = s.nations[id].milestones ?? []
      const step = firstWarStep(s, world, id, !reached.includes('war') ? 'war' : !reached.includes('win') ? 'win' : 'capture')
      if (!step) return
      const region = 'region' in step.target ? step.target.region : undefined
      if (!region) return
      const target = s.regions[region].owner
      if (/press Build a case/.test(step.how)) {
        const order: Order = { type: 'buildCase', nationId: id, target }
        if (validateOrder(s, world, order, pending) === null) pending.push(order)
      } else if (/declare war while/.test(step.how)) {
        now({ type: 'declareWar', nationId: id, target })
        doStep()
      } else if (step.target.desk === 'warRoom') {
        now({ type: 'attack', nationId: id, target: region, commit: 'main', stance: 'assault', units: presetUnits(attackPool(s, id), 'allin', world.regions[region].coastal) })
      }
    }
    for (let i = 0; i < 3; i++) if (computeEconomy(s, world, id).netCapital > 4 && s.nations[id].resources.capital > 40) now({ type: 'queueTrain', nationId: id, unit: 'infantry' })
    doStep()
    if (s.nations[id].milestones?.includes('capture')) return month
    s = resolveTurn(structuredClone(s), world, pending)
    if (s.pendingEvent) s = applyEventChoice(s, world, 0)
    if (!s.nations[id].alive) return null
  }
  return null
}

describe('a new player who follows the First steps', () => {
  it.each(['egypt', 'kenya', 'poland', 'austria', 'mexico', 'vietnam'])('takes a first country within a year as %s', (id) => {
    const month = followTheGuide(id, 12)
    expect(month).not.toBeNull()
  }, 60000)
})
