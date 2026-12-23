import { TECHS } from '../data/techTree'
import { COSTS } from '../data/unitTypes'
import { JUSTIFY } from '../data/war'
import type { AdviceTarget } from './advisor'
import { presetUnits } from './commander'
import { attackPool, compactUnits } from './deploy'
import { computeEconomy } from './economy'
import { forecastMemo } from './forecast'
import { atWar, justificationOf, pairKey, totalUnits } from './helpers'
import { powerView } from './intel'
import { validateOrder } from './orders'
import type { GameState, Milestone, NationId, Order, RegionId, WorldMap } from './types'
import { canAttackRegion } from './warfare'

/**
 * What to do about a first technology while none can be paid for: many countries start without a university and earn about one research a month.
 * Null once something is affordable, when the general text is right.
 */
export function researchStep(s: GameState, map: WorldMap, nationId: NationId): { how: string; target: AdviceTarget; months: number } | null {
  const n = s.nations[nationId]
  if (!n?.alive) return null
  // What the tree would offer with research to spare, so prerequisites and rules still count.
  const funded = { ...s, nations: { ...s.nations, [nationId]: { ...n, resources: { ...n.resources, tp: 1e6 } } } }
  const open = TECHS.filter((t) => validateOrder(funded, map, { type: 'research', nationId, techId: t.id }, []) === null)
  if (open.length === 0) return null
  const price = Math.min(...open.map((t) => t.cost))
  if (n.resources.tp >= price) return null
  const income = computeEconomy(s, map, nationId).tpGain
  const months = income > 0 ? Math.ceil((price - n.resources.tp) / income) : Infinity
  const wait = `The cheapest costs ${price} research and you have ${Math.floor(n.resources.tp)}`
  if (months <= 3) return { how: `${wait}: ready in ${months} month${months === 1 ? '' : 's'}.`, target: { desk: 'research' }, months }
  return { how: `${wait}, with ${income.toFixed(1)} more a month. Build a university to speed it up, and carry on with the next step.`, target: { desk: 'economy', tab: 'country', region: n.capital }, months }
}

/** What to call a win likely enough to send a new player into. */
const GOOD_ODDS = 0.6
const RUNS = 48

/** The month as it would be with a war against `target`'s owner under way and `extra` more infantry in the army. */
function asIf(s: GameState, nationId: NationId, target: RegionId, extra: number): GameState {
  const n = s.nations[nationId]
  const key = pairKey(nationId, s.regions[target].owner)
  const military = { ...n.military, units: { ...n.military.units, infantry: n.military.units.infantry + extra } }
  return { ...s, wars: s.wars.includes(key) ? s.wars : [...s.wars, key], nations: { ...s.nations, [nationId]: { ...n, military } } }
}

/** The chance to win at `target` with everything, if `extra` more infantry stood ready: the War Room's own forecast. */
function oddsAt(s: GameState, map: WorldMap, nationId: NationId, target: RegionId, extra = 0): number {
  const what = asIf(s, nationId, target, extra)
  const units = presetUnits(attackPool(what, nationId), 'allin', map.regions[target].coastal)
  if (totalUnits(units) < 0.05) return 0
  return forecastMemo(what, map, nationId, { target, stance: 'assault', units: compactUnits(units) }, RUNS)?.winChance ?? 0
}

/** Roughly how much more infantry turns the odds at `target`, in the steps a player thinks in. Null when no sensible number would. */
function infantryNeeded(s: GameState, map: WorldMap, nationId: NationId, target: RegionId): number | null {
  for (const extra of [2, 4, 6, 8, 10, 15, 20, 30, 40]) if (oddsAt(s, map, nationId, target, extra) >= GOOD_ODDS) return extra
  return null
}

/**
 * The next thing to do about a first war, worked out from the month: who is the easiest neighbor by the War Room's own odds, how much bigger the army
 * has to be if none can be beaten yet, whether a case is being built, and whether the reason for war is ready. Once at war it points at the enemy country that can be attacked. Null when the general text is all there is to say.
 */
export function firstWarStep(s: GameState, map: WorldMap, nationId: NationId, step: Milestone, pending: Order[] = []): { how: string; target: AdviceTarget } | null {
  const n = s.nations[nationId]
  if (!n?.alive || (step !== 'war' && step !== 'win' && step !== 'capture')) return null
  if (step !== 'war') {
    const open = Object.values(s.regions)
      .filter((r) => atWar(s, nationId, r.owner) && canAttackRegion(s, map, nationId, r.id).ok)
      .sort((a, b) => a.line - b.line || (a.id < b.id ? -1 : 1))[0]
    if (!open) return null
    const place = map.regions[open.id].name
    // Whoever fought this month is spent until the next: that is not a weak army.
    if (n.military.exposed > 0.5 || (n.military.sent && totalUnits(attackPool(s, nationId)) < totalUnits(n.military.sent))) {
      return { how: `Your army has fought this month. End the month and it can strike again at ${place}, whose Defense Line is at ${open.line.toFixed(1)}.`, target: { desk: 'military', tab: 'wars' } }
    }
    const odds = oddsAt(s, map, nationId, open.id)
    if (odds < GOOD_ODDS) {
      const more = infantryNeeded(s, map, nationId, open.id)
      return {
        how: `Your army is too small to win at ${place} yet: about ${Math.round(odds * 100)}% with everything. ${more ? `Train roughly ${more} more infantry divisions first.` : 'Train more units and better weapons first, or offer peace.'}`,
        target: { desk: 'military', tab: 'forces' },
      }
    }
    return {
      how: step === 'win' ? `Open the War Room on ${place}. It shows your chance to win before you send anyone.` : `${place}'s Defense Line is at ${open.line.toFixed(1)}. Each battle you win pushes it down, and at zero the country is yours.`,
      target: { desk: 'warRoom', region: open.id },
    }
  }
  const capitalOf = (id: NationId): RegionId => (s.regions[s.nations[id].capital]?.owner === id ? s.nations[id].capital : (Object.values(s.regions).find((r) => r.owner === id)?.id ?? s.nations[id].capital))
  // Whether a war is possible at all: the influence it costs can still be saved up, so it is left out here.
  const funded = { ...s, nations: { ...s.nations, [nationId]: { ...n, resources: { ...n.resources, pp: 1e6 } } } }
  const allowed = (id: NationId) => validateOrder(funded, map, { type: 'declareWar', nationId, target: id }, []) === null
  const reason = Object.keys(s.nations).find((id) => s.nations[id].alive && justificationOf(s, nationId, id) && allowed(id))
  const price = COSTS.declareWarWithCasusBelli
  if (reason && n.resources.pp < price) return { how: `You have a reason to fight ${s.nations[reason].name}. Declaring war costs ${price} influence and you have ${Math.floor(n.resources.pp)}: it grows every month.`, target: { desk: 'map', region: capitalOf(reason) } }
  if (reason) return { how: `You have a reason to fight ${s.nations[reason].name}: ${justificationOf(s, nationId, reason)!.reason.toLowerCase()}. Open its card and declare war while the reason lasts.`, target: { desk: 'map', region: capitalOf(reason) } }
  const file = s.cases.find((c) => c.holder === nationId && s.nations[c.target]?.alive)
  const queued = pending.find((o) => o.type === 'buildCase' && o.nationId === nationId)
  const against = file?.target ?? (queued?.type === 'buildCase' ? queued.target : undefined)
  if (against) {
    // The month that finishes the case has to end too.
    const months = file ? Math.max(1, file.ready - s.turn + 1) : JUSTIFY.caseMonths + 1
    return { how: `Your case against ${s.nations[against].name} is ready after ${months} more month${months === 1 ? '' : 's'}. Train units until then, and end the month to move on.`, target: { desk: 'military', tab: 'forces' } }
  }
  const near = new Set<NationId>()
  for (const r of Object.values(s.regions)) if (r.owner === nationId) for (const id of [...map.regions[r.id].neighbors, ...map.regions[r.id].seaLanes]) if (s.regions[id] && s.regions[id].owner !== nationId) near.add(s.regions[id].owner)
  const options = [...near]
    .filter(allowed)
    .map((id) => ({ id, region: capitalOf(id), reach: canAttackRegion(asIf(s, nationId, capitalOf(id), 0), map, nationId, capitalOf(id)) }))
    .map((c) => ({ ...c, odds: c.reach.ok ? oddsAt(s, map, nationId, c.region) : 0, power: powerView(s, nationId, c.id).value }))
    .sort((a, b) => b.odds - a.odds || Number(b.reach.ok && !b.reach.bySea) - Number(a.reach.ok && !a.reach.bySea) || a.power - b.power || (a.id < b.id ? -1 : 1))
  const best = options[0]
  if (!best) return null
  if (best.odds >= GOOD_ODDS) {
    return { how: `${s.nations[best.id].name} looks like a neighbor you can beat. Open its card and press Build a case (${JUSTIFY.caseCost} influence). In ${JUSTIFY.caseMonths} months you have a reason, and war is cheap.`, target: { desk: 'map', region: best.region } }
  }
  // Nobody can be beaten yet: which one takes the least, and how much that is.
  const reachable = options.filter((c) => c.reach.ok).slice(0, 6)
  const needs = reachable.map((c) => ({ ...c, more: infantryNeeded(s, map, nationId, c.region) ?? Infinity })).sort((a, b) => a.more - b.more)[0]
  if (needs && needs.more < Infinity) {
    return { how: `Your army is too small to beat a neighbor yet. ${s.nations[needs.id].name} is the easiest: train roughly ${needs.more} more infantry divisions, then build a case against it.`, target: { desk: 'military', tab: 'forces' } }
  }
  return { how: 'Every neighbor is too strong for now. Grow your economy, build a barracks and train an army before you pick a fight.', target: { desk: 'economy', tab: 'country', region: n.capital } }
}
