import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate'
import { dayDate } from '../engine/calendar'
import { turnDate } from '../engine/helpers'
import type { GameState, Order } from '../engine/types'

/**
 * Save slots and automatic backups on this device.
 *
 * The running game is the autosave (plain JSON, written often, see store.ts). Everything kept for longer is squeezed: a campaign is half
 * a megabyte at the start and a full one four years in, a browser gives a site about five in all, and squeezed it is a fifth of that.
 *
 * Backups are written by the game itself, so no single mistake can cost a campaign: at the start of each quarter, and whenever another
 * game is about to take the autosave's place.
 */

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const BACKUP_KEY = 'worlds-of-others-backups-v1'
/** Backups kept of the campaign being played: a year back, a quarter at a time. */
export const KEEP_SAME = 5
/** The newest backup of this many other campaigns is kept too. */
export const KEEP_OTHERS = 2
/** Months between automatic backups. */
export const BACKUP_EVERY = 3

/** What a list of saves shows, readable without unpacking the game. */
export interface SaveInfo {
  nation: string
  date: string
  live: boolean
  turn: number
  savedAt: number
}

export interface Backup extends SaveInfo {
  id: string
  /** Which campaign it belongs to. */
  campaign: string
}

interface Packed extends SaveInfo {
  v: 2
  gz: string
}

type StoredBackup = Backup & Packed

function toText(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

const squeeze = (value: unknown): string => toText(gzipSync(strToU8(JSON.stringify(value)), { level: 6, mtime: 0 }))
const unsqueeze = (text: string): unknown => JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)))))

/** The line a save shows in a list, or null for something that is not a game. */
export function infoOf(game: GameState | null | undefined, savedAt: number): SaveInfo | null {
  const nation = game?.nations?.[game.playerId]?.name
  if (!game || !nation) return null
  const live = game.settings?.mode === 'live'
  return { nation, live, turn: game.turn, date: live ? dayDate(game.turn, game.day ?? 0) : turnDate(game.turn), savedAt }
}

/** Two saves with the same key are the same campaign at different times. */
export const campaignOf = (g: GameState): string => [g.seed, g.playerId, g.settings?.mode ?? 'turns', g.settings?.difficulty ?? '', g.scenario?.id ?? ''].join('|')

/** A game and its waiting orders as the text a slot holds. Null when it is not a game. */
export function packSave(game: GameState, orders: Order[], now: number): string | null {
  const info = infoOf(game, now)
  return info ? JSON.stringify({ v: 2, ...info, gz: squeeze({ game, orders }) } satisfies Packed) : null
}

/** What a slot holds, without opening the game. Reads slots written before they were squeezed as well. Null when empty or damaged. */
export function readInfo(raw: string | null): SaveInfo | null {
  if (!raw) return null
  try {
    const s = JSON.parse(raw) as Partial<Packed> & { game?: GameState }
    if (s.gz !== undefined) return s.nation ? { nation: s.nation, date: s.date ?? '', live: s.live === true, turn: s.turn ?? 1, savedAt: s.savedAt ?? 0 } : null
    return infoOf(s.game, s.savedAt ?? 0)
  } catch {
    return null
  }
}

/** Opens what `packSave` wrote, or a slot from before saves were squeezed. Throws when it is damaged. */
export function unpackSave(raw: string): { game: GameState; orders?: Order[] } {
  const s = JSON.parse(raw) as Partial<Packed> & { game?: GameState; orders?: Order[] }
  const out = s.gz !== undefined ? (unsqueeze(s.gz) as { game?: GameState; orders?: Order[] }) : s
  if (!out.game?.nations) throw new Error('not a save')
  return { game: out.game, orders: out.orders }
}

/** Which backups to keep, newest first: a year of this campaign, and the last of a couple of others. */
export function thin<T extends Backup>(list: T[], campaign: string): T[] {
  const newest = [...list].sort((a, b) => b.savedAt - a.savedAt)
  const others = new Set<string>()
  let same = 0
  return newest.filter((b) => {
    if (b.campaign === campaign) return ++same <= KEEP_SAME
    if (others.has(b.campaign) || others.size >= KEEP_OTHERS) return false
    others.add(b.campaign)
    return true
  })
}

function readAll(store: Store | null): StoredBackup[] {
  try {
    const raw = JSON.parse(store?.getItem(BACKUP_KEY) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((b): b is StoredBackup => !!b && typeof b.id === 'string' && typeof b.gz === 'string' && typeof b.campaign === 'string') : []
  } catch {
    return []
  }
}

/** The backups on this device, newest first, without their games. */
export function listBackups(store: Store | null): Backup[] {
  return readAll(store)
    .sort((a, b) => b.savedAt - a.savedAt)
    .map(({ id, campaign, nation, date, live, turn, savedAt }) => ({ id, campaign, nation, date, live, turn, savedAt }))
}

/** Keeps a copy of a game. Storage that is full gives up the oldest copies first; false only when not even one fits. */
export function addBackup(store: Store | null, game: GameState, orders: Order[], now: number): boolean {
  const info = infoOf(game, now)
  if (!store || !info) return false
  const campaign = campaignOf(game)
  const entry: StoredBackup = { v: 2, id: `${now}-${game.turn}`, campaign, ...info, gz: squeeze({ game, orders }) }
  // The same month of the same campaign is replaced, so opening and leaving a game over and over never pushes older months out.
  const rest = readAll(store).filter((b) => !(b.campaign === campaign && b.turn === game.turn))
  const keep = thin([entry, ...rest], campaign)
  for (let n = keep.length; n >= 1; n--) {
    try {
      store.setItem(BACKUP_KEY, JSON.stringify(keep.slice(0, n)))
      return true
    } catch {
      /* one copy fewer */
    }
  }
  return false
}

export function openBackup(store: Store | null, id: string): { game: GameState; orders?: Order[] } | null {
  const found = readAll(store).find((b) => b.id === id)
  if (!found) return null
  try {
    return unpackSave(JSON.stringify(found))
  } catch {
    return null
  }
}

/** Gives up the oldest backup to make room for the running game. False when there is none left. */
export function dropOldestBackup(store: Store | null): boolean {
  const all = readAll(store).sort((a, b) => b.savedAt - a.savedAt)
  if (!store || all.length === 0) return false
  try {
    if (all.length === 1) store.removeItem(BACKUP_KEY)
    else store.setItem(BACKUP_KEY, JSON.stringify(all.slice(0, -1)))
    return true
  } catch {
    return false
  }
}
