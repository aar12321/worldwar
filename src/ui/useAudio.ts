import { useEffect } from 'react'
import { gameAudio } from '../audio/audio'
import type { SfxName } from '../audio/sfx'
import { isLive } from '../engine/calendar'
import { enemiesOf } from '../engine/helpers'
import { incomingMissiles } from '../engine/missiles'
import type { GameState } from '../engine/types'
import { fxEngine } from '../fx/runtime'
import { useGame, type GameStore } from '../store'

type Heard = Pick<GameStore, 'game' | 'orders' | 'undoStack' | 'toasts' | 'fxQueue'>

const threats = (g: GameState): number => incomingMissiles(g, g.playerId).length + (g.nukes ?? []).filter((n) => n.nationId !== g.playerId && g.regions[n.target]?.owner === g.playerId).length
const offers = (g: GameState): number => g.proposals.filter((p) => p.to === g.playerId).length + (g.pendingEvent || g.pendingEvents?.[g.playerId] ? 1 : 0)

/** What a change in the game sounds like. Pure, so the tests can ask it. */
export function soundsFor(now: Heard, before: Heard): SfxName[] {
  const out: SfxName[] = []
  const newest = now.toasts.at(-1)
  if (newest && newest.id !== before.toasts.at(-1)?.id && !before.toasts.some((t) => t.id === newest.id)) {
    if (newest.tone === 'error') out.push('error')
    else if (newest.tone === 'success') out.push('success')
  }
  const g = now.game
  const old = before.game
  // Opening or leaving a game is not something that happened in it.
  if (!g || !old || g.seed !== old.seed || g.playerId !== old.playerId) return out
  // The end waits for the last battle to be watched, as its window does.
  const over = (s: Heard) => !!s.game && s.game.outcome !== 'playing' && s.fxQueue.length === 0
  if (over(now)) return over(before) ? out : [g.outcome === 'victory' && (g.winner ?? g.playerId) === g.playerId ? 'victory' : 'defeat']
  if (g === old) {
    if (now.orders.length > before.orders.length) out.push('order')
    else if (now.orders.length < before.orders.length) out.push('undo')
    return out
  }
  const wars = enemiesOf(g, g.playerId).length - enemiesOf(old, old.playerId).length
  if (threats(g) > threats(old)) out.push('alarm')
  if (now.undoStack.length < before.undoStack.length && g.turn === old.turn && !isLive(g)) out.push('undo')
  else if (wars > 0) out.push('war')
  else if (wars < 0) out.push('peace')
  else if (g.turn !== old.turn) {
    if (!isLive(g)) out.push('turn')
  } else if (now.undoStack.length > before.undoStack.length) out.push('order')
  if (offers(g) > offers(old)) out.push('notice')
  return out
}

/** Connects the game to its sound: the settings, the first touch that lets a page make noise, what happens, and the mood of the music. */
export function useAudio() {
  useEffect(() => {
    gameAudio.configure(useGame.getState().settings.audio)
    const moodOf = (g: GameState | null) => (!g ? 'menu' : g.outcome === 'playing' && enemiesOf(g, g.playerId).length > 0 ? 'war' : 'peace')
    gameAudio.mood(moodOf(useGame.getState().game))
    const unsub = useGame.subscribe((st, prev) => {
      if (st.settings.audio !== prev.settings.audio) gameAudio.configure(st.settings.audio)
      if (st.game !== prev.game) gameAudio.mood(moodOf(st.game))
      if (st.game !== prev.game || st.orders !== prev.orders || st.toasts !== prev.toasts || st.fxQueue !== prev.fxQueue) for (const name of soundsFor(st, prev)) gameAudio.play(name)
    })
    fxEngine.onSound = (name, strength) => gameAudio.play(name, strength)
    const wake = () => gameAudio.unlock()
    const click = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.('button, summary, [role="tab"], [role="radio"], select, input[type="checkbox"]')
      if (el && !(el as HTMLButtonElement).disabled) gameAudio.play('click')
    }
    const hidden = () => gameAudio.visibility(document.hidden)
    window.addEventListener('pointerdown', wake, true)
    window.addEventListener('keydown', wake, true)
    document.addEventListener('click', click, true)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      unsub()
      fxEngine.onSound = null
      window.removeEventListener('pointerdown', wake, true)
      window.removeEventListener('keydown', wake, true)
      document.removeEventListener('click', click, true)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [])
}
