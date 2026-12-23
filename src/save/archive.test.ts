import { beforeEach, describe, expect, it } from 'vitest'
import { createInitialState } from '../data/startingNations'
import type { GameState } from '../engine/types'
import { getWorld } from '../map/world'
import { peekBackups, peekSlot, useGame } from '../store'
import { addBackup, BACKUP_KEY, campaignOf, dropOldestBackup, KEEP_OTHERS, KEEP_SAME, listBackups, openBackup, packSave, readInfo, unpackSave } from './archive'
import { createTabGuard } from './tabGuard'

/** Storage that refuses to hold more than `limit` characters, as a browser does. */
function store(limit = Infinity) {
  const m = new Map<string, string>()
  return {
    m,
    getItem: (k: string) => m.get(k) ?? null,
    setItem(k: string, v: string) {
      let used = v.length
      for (const [key, text] of m) if (key !== k) used += text.length
      if (used > limit) throw new Error('QuotaExceededError')
      m.set(k, v)
    },
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    length: 0,
  }
}

const start = (seed = 1, nation = 'germany'): GameState => createInitialState(getWorld().map, { playerRegionId: nation, seed, difficulty: 'normal' })
const at = (g: GameState, turn: number): GameState => ({ ...g, turn })

describe('a packed save', () => {
  it('opens as exactly the game and orders it was given, in far less room', () => {
    const g = start()
    const orders = [{ type: 'build', nationId: 'germany', regionId: 'germany', building: 'farm' }] as never
    const text = packSave(g, orders, 5)!
    const plain = JSON.stringify(g)
    expect(text.length).toBeLessThan(plain.length / 3)
    const back = unpackSave(text)
    expect(JSON.stringify(back.game)).toBe(plain)
    expect(back.orders).toEqual(orders)
    expect(readInfo(text)).toMatchObject({ nation: 'Germany', live: false, turn: 1, savedAt: 5 })
  })

  it('still reads slots written before saves were squeezed', () => {
    const old = JSON.stringify({ savedAt: 9, game: start(), orders: [] })
    expect(readInfo(old)).toMatchObject({ nation: 'Germany', savedAt: 9 })
    expect(unpackSave(old).game.playerId).toBe('germany')
  })

  it('names in any alphabet survive', () => {
    const g = start()
    g.nations.germany.name = "Côte d'Ivoire 日本 🌍"
    expect(unpackSave(packSave(g, [], 1)!).game.nations.germany.name).toBe("Côte d'Ivoire 日本 🌍")
  })

  it('damaged text is reported, never opened as a game', () => {
    const text = packSave(start(), [], 1)!
    expect(readInfo('{')).toBeNull()
    expect(readInfo(null)).toBeNull()
    expect(() => unpackSave(text.replace(/"gz":".{40}/, '"gz":"AAAA'))).toThrow()
    expect(() => unpackSave('{"game":{}}')).toThrow()
  })
})

describe('automatic backups', () => {
  it('keep a year of this campaign and the last of a few others', () => {
    const s = store()
    const others = [start(2), start(3), start(4)]
    others.forEach((g, i) => addBackup(s, g, [], i + 1))
    const mine = start(1)
    for (let i = 0; i < 9; i++) addBackup(s, at(mine, 1 + i * 3), [], 100 + i)
    const list = listBackups(s)
    const own = list.filter((b) => b.campaign === campaignOf(mine))
    expect(own.map((b) => b.turn)).toEqual([25, 22, 19, 16, 13])
    expect(own).toHaveLength(KEEP_SAME)
    expect(list.filter((b) => b.campaign !== campaignOf(mine))).toHaveLength(KEEP_OTHERS)
    expect(openBackup(s, own[4].id)!.game.turn).toBe(13)
  })

  it('the same month again replaces its copy instead of pushing older months out', () => {
    const s = store()
    const g = start()
    addBackup(s, at(g, 1), [], 1)
    for (let i = 0; i < 10; i++) addBackup(s, at(g, 4), [], 10 + i)
    expect(listBackups(s).map((b) => b.turn)).toEqual([4, 1])
  })

  it('full storage gives up the oldest copies and keeps the newest', () => {
    const g = start()
    const one = packSave(g, [], 1)!.length
    const s = store(one * 2.5)
    for (let i = 0; i < 5; i++) expect(addBackup(s, at(g, 1 + i * 3), [], i + 1)).toBe(true)
    expect(listBackups(s).map((b) => b.turn)).toEqual([13, 10])
    expect(addBackup(store(10), g, [], 1)).toBe(false)
  })

  it('damaged backups read as none', () => {
    const s = store()
    s.m.set(BACKUP_KEY, 'not json')
    expect(listBackups(s)).toEqual([])
    expect(openBackup(s, 'x')).toBeNull()
    expect(dropOldestBackup(s)).toBe(false)
  })
})

describe('two tabs on one save', () => {
  function tab(id: string, s: ReturnType<typeof store>, tabs: ((e: StorageEvent) => void)[]) {
    let told = 0
    const at = tabs.length
    const shared = { ...s, setItem: (k: string, v: string) => (s.setItem(k, v), tabs.forEach((f, i) => i !== at && f({ key: k, newValue: v } as StorageEvent))) } as unknown as Storage
    const guard = createTabGuard(id, () => shared, { addEventListener: ((_: string, f: (e: StorageEvent) => void) => tabs.push(f)) as never }, () => told++, () => {})
    return { guard, told: () => told }
  }

  it('the tab that opened the game last has it, the other is told once, and can take it back', () => {
    const s = store()
    const tabs: ((e: StorageEvent) => void)[] = []
    const a = tab('a', s, tabs)
    const b = tab('b', s, tabs)
    a.guard.claim()
    expect(b.guard.displaced()).toBe(false)
    b.guard.claim()
    expect([a.guard.displaced(), a.told(), b.guard.displaced(), b.told()]).toEqual([true, 1, false, 0])
    a.guard.claim()
    expect([a.guard.displaced(), b.guard.displaced(), b.told()]).toEqual([false, true, 1])
  })
})

describe('the store never costs a player a campaign', () => {
  let s: ReturnType<typeof store>
  beforeEach(() => {
    s = store()
    globalThis.localStorage = s as unknown as Storage
    useGame.setState({ online: null, fxQueue: [], summary: null, warRoom: null, helpOpen: false, running: false, undoStack: [], game: null, orders: [] })
  })
  const play = (seed: number, nation = 'germany') => useGame.getState().newGame({ playerRegionId: nation, seed, difficulty: 'normal' })

  it('starting a new game keeps the old one as a backup, up to the last click, and it loads again', () => {
    play(1)
    // This order is still waiting for the delayed save when the new game starts.
    useGame.getState().issueOrder({ type: 'build', nationId: 'germany', regionId: 'germany', building: 'farm' })
    const farms = useGame.getState().game!.regions.germany.buildings.farm
    play(2, 'poland')
    const kept = peekBackups().find((b) => b.nation === 'Germany')!
    expect(kept).toBeTruthy()
    expect(useGame.getState().loadBackup(kept.id)).toBe(true)
    expect(useGame.getState().game!.playerId).toBe('germany')
    expect(useGame.getState().game!.regions.germany.buildings.farm).toBe(farms)
    // And the game that was open is kept in its turn.
    expect(peekBackups().some((b) => b.nation === 'Poland')).toBe(true)
  })

  it('a lost game can go back: its autosave is gone but its quarters are not', () => {
    play(1)
    for (let i = 0; i < 3; i++) {
      useGame.setState({ summary: null, fxQueue: [], game: { ...useGame.getState().game!, pendingEvent: null } as GameState })
      useGame.getState().endTurn()
    }
    expect(useGame.getState().game!.turn).toBe(4)
    useGame.getState().abandonGame()
    expect(useGame.getState().hasSave).toBe(false)
    const back = peekBackups().find((b) => b.turn === 4)!
    expect(useGame.getState().loadBackup(back.id)).toBe(true)
    expect(useGame.getState().game!.turn).toBe(4)
    expect(useGame.getState().hasSave).toBe(true)
  }, 60_000)

  it('when storage is full, backups make room for the save the player asked for', () => {
    play(1)
    const g = useGame.getState().game!
    addBackup(s, start(7), [], 1)
    addBackup(s, start(8), [], 2)
    const used = [...s.m.values()].reduce((n, v) => n + v.length, 0)
    const tight = store(used + 1000)
    for (const [k, v] of s.m) tight.m.set(k, v)
    globalThis.localStorage = tight as unknown as Storage
    expect(useGame.getState().saveSlot(1)).toBe(true)
    expect(peekSlot(1)!.nation).toBe(g.nations.germany.name)
    expect(peekBackups()).toHaveLength(1)
  })

  it('a damaged backup or slot is refused and the open game stays', () => {
    play(1)
    const before = useGame.getState().game
    s.m.set('x', '')
    expect(useGame.getState().loadBackup('gone')).toBe(false)
    expect(useGame.getState().game).toBe(before)
  })
})
