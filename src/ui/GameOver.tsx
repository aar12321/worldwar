import { useEffect, useRef, useState } from 'react'
import { dayDate, isLive } from '../engine/calendar'
import { turnDate } from '../engine/helpers'
import type { GameState, HistoryPoint } from '../engine/types'
import { controlled, countriesTaken, goalSentence, populationShare } from '../engine/victory'
import { campaignOf } from '../save/archive'
import { peekBackups, useGame } from '../store'
import { Spark } from './Charts'
import { fmt } from './hooks'
import { Modal } from './Modal'
import { LoadGame } from './Saves'

/** Fireworks behind the winner's name. A small canvas that draws itself for a while and then stops for good. */
function Fireworks({ color }: { color: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.scale(dpr, dpr)
    const colors = ['#ffd60a', '#ffffff', '#64d2ff', '#ff9f0a', color]
    const sparks: { x: number; y: number; vx: number; vy: number; life: number; age: number; color: string }[] = []
    const burst = () => {
      const x = w * (0.12 + Math.random() * 0.76)
      const y = h * (0.15 + Math.random() * 0.4)
      const c = colors[Math.floor(Math.random() * colors.length)]
      const n = 34
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2
        const v = 45 + Math.random() * 55
        sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 + Math.random() * 0.7, age: 0, color: c })
      }
    }
    let raf = 0
    let last = 0
    let elapsed = 0
    let next = 0.25
    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0
      last = now
      elapsed += dt
      if (elapsed > next && elapsed < 9) {
        burst()
        next = elapsed + 0.3 + Math.random() * 0.45
      }
      ctx.clearRect(0, 0, w, h)
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.age += dt
        if (s.age > s.life) {
          sparks.splice(i, 1)
          continue
        }
        s.vx *= 1 - 1.4 * dt
        s.vy = s.vy * (1 - 1.4 * dt) + 42 * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        ctx.globalAlpha = (1 - s.age / s.life) ** 1.5
        ctx.strokeStyle = s.color
        ctx.lineWidth = 1.8
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(s.x, s.y)
        ctx.lineTo(s.x - s.vx * 0.05, s.y - s.vy * 0.05)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      if (elapsed < 9 || sparks.length) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [color])
  return <canvas ref={ref} className="absolute inset-0 w-full h-full" aria-hidden />
}

/** A laurel for the winner, a broken shield for the fallen. */
function Emblem({ won, color }: { won: boolean; color: string }) {
  if (!won)
    return (
      <svg viewBox="0 0 120 120" className="w-24 h-24" aria-hidden="true">
        <path d="M60 10l40 14v32c0 26-16 44-40 54C36 100 20 82 20 56V24z" fill={color} opacity="0.35" stroke="#ff8a84" strokeWidth="3" strokeLinejoin="round" />
        <path d="M66 12L52 42l16 12-20 22 12 34" fill="none" stroke="#15171c" strokeWidth="7" strokeLinejoin="bevel" />
        <path d="M66 12L52 42l16 12-20 22 12 34" fill="none" stroke="#ff8a84" strokeWidth="2" strokeLinejoin="bevel" />
      </svg>
    )
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const a = ((118 + i * 16.5) * Math.PI) / 180
    return { x: 60 + Math.cos(a) * 43, y: 58 + Math.sin(a) * 43, turn: 118 + i * 16.5 + 58 }
  })
  const branch = leaves.map((l, i) => <ellipse key={i} cx={l.x} cy={l.y} rx="11" ry="4.6" transform={`rotate(${l.turn} ${l.x} ${l.y})`} fill="#ffd60a" />)
  return (
    <svg viewBox="0 0 120 120" className="w-28 h-28" aria-hidden="true">
      {branch}
      <g transform="matrix(-1 0 0 1 120 0)">{branch}</g>
      <circle cx="60" cy="58" r="25" fill={color} stroke="#fff" strokeWidth="2.5" />
      <path d="M60 42l4.9 10 11 1.6-8 7.7 1.9 11L60 67.1l-9.8 5.2 1.9-11-8-7.7 11-1.6z" fill="#fff" />
    </svg>
  )
}

/** The campaign in four numbers and three lines: how long, how far, and how it went month by month. */
function Story({ game, id }: { game: GameState; id: string }) {
  const history: HistoryPoint[] = (game.history ?? []).filter((h) => h.nation === id)
  const months = game.turn
  const years = Math.floor(months / 12)
  const most = Math.max(controlled(game, id), ...history.map((h) => h.countries))
  const stats: [string, string][] = [
    ['Lasted', years >= 1 ? `${years} year${years === 1 ? '' : 's'}${months % 12 ? `, ${months % 12} mo` : ''}` : `${months} month${months === 1 ? '' : 's'}`],
    ['Countries taken', String(countriesTaken(game, id))],
    ['Most held at once', String(most)],
    ["World's people", `${(populationShare(game, id) * 100).toFixed(1)}%`],
  ]
  return (
    <>
      <dl className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        {stats.map(([k, v]) => (
          <div key={k} className="inset-card py-3 px-1">
            <dt className="label">{k}</dt>
            <dd className="text-[22px] font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {history.length > 2 && (
        <div className="mt-3 grid sm:grid-cols-3 gap-3">
          <Spark label="Countries" values={history.map((h) => h.countries)} color="#30d158" />
          <Spark label="Strength" values={history.map((h) => h.power)} color="#0a84ff" />
          <Spark label="Money" values={history.map((h) => h.money)} color="#ffd60a" />
        </div>
      )}
    </>
  )
}

/** How the game ended: a moment for it, the story of the campaign, and the ways on. */
export function GameOver() {
  // Only a finished game is read, so a running game does not re-render this every day.
  const game = useGame((s) => (s.game && s.game.outcome !== 'playing' ? s.game : null))
  const fxBusy = useGame((s) => s.fxQueue.length > 0)
  const quit = useGame((s) => s.quitToMenu)
  const abandon = useGame((s) => s.abandonGame)
  const rematch = useGame((s) => s.rematchOnline)
  const room = useGame((s) => s.online)
  const reduced = useGame((s) => s.settings.reducedMotion)
  const online = !!room
  const [loading, setLoading] = useState(false)
  if (!game || game.outcome === 'playing' || fxBusy) return null
  if (loading && !online) return <LoadGame campaign={campaignOf(game)} onClose={() => setLoading(false)} />
  const win = game.outcome === 'victory'
  // Who won. Single-player saves from before this was recorded have no winner, so the player is it.
  const champion = game.nations[game.winner ?? game.playerId]
  const youWon = win && champion.id === game.playerId
  const p = youWon || !win ? game.nations[game.playerId] : champion
  const when = isLive(game) ? dayDate(game.turn, game.day ?? 0) : turnDate(game.turn)
  // In a room, the winner is a person: say who.
  const players = (room?.lobby?.players ?? []).filter((x) => x.nationId)
  const winnerName = win ? players.find((x) => x.nationId === champion.id)?.name : undefined
  const classic = game.settings.goal === 'classic'
  const reason = win
    ? classic
      ? `${winnerName ? `${winnerName} (${p.name})` : p.name} was first to ${goalSentence(game)}, as of ${when}.`
      : `${winnerName ? `${winnerName} (${p.name})` : p.name} holds the whole world: ${controlled(game, p.id)} countries, as of ${when}.`
    : game.humans.length > 1 || online
      ? `Every player's nation has fallen, as of ${when}.`
      : p.alive && game.scenario
        ? `Time ran out, as of ${when}: you did not manage to ${goalSentence(game)} in time.`
        : `${p.name} fell ${isLive(game) ? 'on' : 'in'} ${when}. The nation is gone, so the game is lost.`
  const standings = players
    .map((x) => {
      const n = game.nations[x.nationId as string]
      const last = (game.history ?? []).filter((h) => h.nation === x.nationId).at(-1)
      return { name: x.name, nation: n, countries: controlled(game, x.nationId as string), people: populationShare(game, x.nationId as string), power: last?.power ?? 0, out: !n?.alive || game.eliminated.includes(x.nationId as string), won: game.winner === x.nationId }
    })
    .sort((a, b) => Number(b.won) - Number(a.won) || Number(a.out) - Number(b.out) || b.countries - a.countries)
  const canGoBack = !online && !win && peekBackups().some((b) => b.campaign === campaignOf(game))
  return (
    <Modal
      title={youWon ? 'You won' : win ? `${winnerName ?? champion.name} won` : game.humans.length > 1 || online ? 'Every nation has fallen' : p.alive && game.scenario ? 'Out of time' : 'Your nation has fallen'}
      kicker={youWon ? 'Victory' : win ? 'Game over' : 'Defeat'}
      tone={youWon ? '#30d158' : '#ff453a'}
      wide
      footer={
        <>
          <button className="btn px-5 py-2.5 text-[15px]" onClick={quit}>
            {online ? 'Leave the room' : 'Back to the menu'}
          </button>
          {canGoBack && (
            <button className="btn px-5 py-2.5 text-[15px]" onClick={() => setLoading(true)}>
              Go back to an earlier month
            </button>
          )}
          {!online && (
            <button className="btn btn-primary px-5 py-2.5 text-[15px]" data-autofocus onClick={abandon}>
              New game
            </button>
          )}
          {online && room?.host && (
            <button className="btn btn-primary px-5 py-2.5 text-[15px]" data-autofocus onClick={rematch} title="Everyone goes back to the lobby, with a new world">
              Rematch
            </button>
          )}
        </>
      }
    >
      <div className={`end-banner ${win ? 'end-won' : 'end-lost'} ${reduced ? '' : 'end-moves'}`} style={{ ['--nation' as string]: p.color }}>
        {win && !reduced && <Fireworks color={p.color} />}
        <div className="end-emblem">
          <Emblem won={win} color={p.color} />
        </div>
        <div className="end-name">{p.name}</div>
        <div className="end-line">{youWon ? 'The world is yours' : win ? 'rules the world' : p.alive ? 'ran out of time' : `${turnDate(1).split(' ').at(-1)} to ${turnDate(game.turn).split(' ').at(-1)}`}</div>
      </div>
      <p className="mt-4 text-[16px] text-white/85">{reason}</p>
      {standings.length > 1 && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-[14px] border-separate border-spacing-y-1" aria-label="Final standings">
            <thead>
              <tr className="text-left text-[12px] text-white/60">
                <th className="font-medium pb-1">Player</th>
                <th className="font-medium pb-1 px-3 text-right whitespace-nowrap">Countries</th>
                <th className="font-medium pb-1 px-3 text-right whitespace-nowrap">World's people</th>
                <th className="font-medium pb-1 px-3 text-right whitespace-nowrap">Strength</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((r) => (
                <tr key={r.name + r.nation?.id} className="bg-white/6">
                  <td className="rounded-l-lg px-3 py-2">
                    <span className="inline-block w-2.5 h-2.5 rounded-full mr-2 align-middle" style={{ background: r.nation?.color }} />
                    <span className="font-semibold">{r.name}</span> <span className="text-white/65">· {r.nation?.name}</span>
                    {r.won && <span className="ml-2 text-[12px] font-semibold text-[#6eeb8a]">Winner</span>}
                    {r.out && <span className="ml-2 text-[12px] text-[#ff8a84]">Out</span>}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.countries}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{(r.people * 100).toFixed(1)}%</td>
                  <td className="rounded-r-lg px-3 py-2 text-right tabular-nums">{fmt(r.power, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Story game={game} id={p.id} />
    </Modal>
  )
}
