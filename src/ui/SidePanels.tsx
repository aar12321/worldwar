import { dayDate, isLive } from '../engine/calendar'
import { Saves } from './Saves'
import { useState } from 'react'
import { turnDate } from '../engine/helpers'
import type { LogKind } from '../engine/types'
import { useGame } from '../store'
import { usePlayerView } from './hooks'
import { DeskTabs, PanelShell } from './panel'
import { useDeskTab } from './deskTab'
import { EmptyState } from './widgets'
import { SettingsRows } from './SettingsRows'
import type { SettingsTab } from './settingsDefs'

const KIND_COLOR: Record<LogKind, string> = {
  news: 'text-[#ffd60a]',
  info: 'text-white/80',
  war: 'text-[#ff8a84]',
  battle: 'text-[#ffd60a]',
  tech: 'text-[#64d2ff]',
  economy: 'text-[#6eeb8a]',
  event: 'text-[#f0a8ff]',
  spy: 'text-[#bf9bff]',
  diplomacy: 'text-[#6cb4ff]',
}

const NEWS_FILTERS: [string, string, LogKind[] | null][] = [
  ['all', 'All', null],
  ['war', 'War', ['war', 'battle']],
  ['diplomacy', 'Diplomacy', ['diplomacy']],
  ['economy', 'Economy', ['economy', 'tech']],
  ['events', 'Events', ['event', 'news', 'spy']],
]

/** The news: your nation's or the world's, by kind, searchable, grouped by month. */
export function LogPanel() {
  const view = usePlayerView()
  const [scope, setScope] = useState<'mine' | 'world'>('mine')
  const [kind, setKind] = useState('all')
  const [query, setQuery] = useState('')
  if (!view) return null
  const { game, player } = view
  const live = isLive(game)
  const kinds = NEWS_FILTERS.find((f) => f[0] === kind)?.[2] ?? null
  const q = query.trim().toLowerCase()
  const entries = game.log
    .filter((l) => (scope === 'world' || l.nations.includes(player.id)) && (!kinds || kinds.includes(l.kind)) && (!q || l.text.toLowerCase().includes(q)))
    .slice(-200)
    .reverse()
  const groups: { turn: number; items: typeof entries }[] = []
  for (const l of entries) {
    const g = groups[groups.length - 1]
    if (g && g.turn === l.turn) g.items.push(l)
    else groups.push({ turn: l.turn, items: [l] })
  }
  return (
    <PanelShell title="News" kicker="What has happened lately" panel="log">
      <div className="segmented">
        <button type="button" aria-pressed={scope === 'mine'} onClick={() => setScope('mine')}>
          Your nation
        </button>
        <button type="button" aria-pressed={scope === 'world'} onClick={() => setScope('world')}>
          The world
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input className="field px-3 py-2 text-[14px] flex-1 min-w-36" placeholder="Search the news" aria-label="Search the news" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Kind of news">
          {NEWS_FILTERS.map(([k, name]) => (
            <button key={k} role="radio" aria-checked={kind === k} className={`btn px-2.5 py-1.5 text-[13px] ${kind === k ? 'btn-primary' : 'btn-quiet'}`} onClick={() => setKind(k)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-3">
        {groups.length === 0 && (q || kind !== 'all' ? <EmptyState compact title="Nothing matches" body="Try another word, or show all kinds of news." action={<button className="btn" onClick={() => { setQuery(''); setKind('all') }}>Clear search and filter</button>} /> : <EmptyState compact title="No news yet" body="Dispatches from your nation and the world appear here as the months pass." />)}
        {groups.map((g) => (
          <section key={g.turn} className="space-y-1.5">
            <h3 className="label sticky top-0 bg-[#1c1c20]/95 py-1 z-10">{turnDate(g.turn)}</h3>
            {g.items.map((l, i) => (
              <div key={i} className="text-sm border-l-2 border-white/15 pl-2">
                {live && l.day !== undefined && <span className="text-[11px] text-white/50 mr-2">{dayDate(l.turn, l.day).split(' ').slice(0, 2).join(' ')}</span>}
                <span className={l.kind === 'economy' && /\b(failed|died)\b/i.test(l.text) ? 'text-[#ff8a84]' : KIND_COLOR[l.kind]}>{l.text}</span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </PanelShell>
  )
}

/** Settings: how the game looks, sounds and behaves. Rows come from settingsDefs.ts; the jump window can open any of them. */
export function SettingsPanel() {
  const quit = useGame((s) => s.quitToMenu)
  const setHelp = useGame((s) => s.setHelp)
  const setHelpTab = useGame((s) => s.setHelpTab)
  const live = useGame((s) => !!s.game && isLive(s.game))
  const tab = (useDeskTab('settings') ?? 'look') as SettingsTab
  return (
    <PanelShell title="Settings" kicker="The game saves itself." panel="settings" tabs={<DeskTabs desk="settings" />}>
      <SettingsRows tab={tab} live={live} />
      {tab === 'saves' && (
        <div className="space-y-4" data-setting="saves">
          <Saves />
          <button className="btn w-full py-2.5 text-[14px]" onClick={() => { setHelpTab('guide'); setHelp(true) }}>
            How the game works
          </button>
          <button className="btn btn-red w-full py-2.5 text-[14px]" onClick={quit}>
            Leave game
          </button>
        </div>
      )}
    </PanelShell>
  )
}
