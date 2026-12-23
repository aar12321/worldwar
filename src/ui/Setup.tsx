import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { DIFFICULTY } from '../data/difficulty'
import { scenarioOf, STANDARD_SCENARIO, type ScenarioDef } from '../data/scenarios'
import { TERRAIN } from '../data/terrain'
import type { Difficulty } from '../engine/types'
import { getWorld } from '../map/world'
import { peekSave, useGame } from '../store'
import { globeBridge } from './globeBridge'
import { difficultyHint, difficultyReason, nationScore, nationTier, rankNations, suggestedDifficulty } from './nationList'
import { OnlineEntry } from './Online'
import { LoadGame } from './Saves'
import { MenuSettings } from './MenuSettings'
import { ScenarioPicker } from './ScenarioPicker'

export function Setup() {
  const { map } = getWorld()
  const selected = useGame((s) => s.selectedRegion)
  const selectRegion = useGame((s) => s.selectRegion)
  const newGame = useGame((s) => s.newGame)
  const loadGame = useGame((s) => s.loadGame)
  const hasSave = useGame((s) => s.hasSave)
  const [query, setQuery] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const [mode, setMode] = useState<'turns' | 'live'>('turns')
  const [scenario, setScenario] = useState<string>(STANDARD_SCENARIO)
  const [scenarioOpen, setScenarioOpen] = useState(false)
  const scenarioDef = scenarioOf(scenario) ?? scenarioOf(STANDARD_SCENARIO)!
  const standard = scenarioDef.id === STANDARD_SCENARIO
  const saved = useMemo(() => (hasSave ? peekSave() : null), [hasSave])
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6))

  const nations = useMemo(() => rankNations(map), [map])
  const [onlineOpen, setOnlineOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [loadOpen, setLoadOpen] = useState(false)
  const askConfirm = useGame((s) => s.askConfirm)
  const [sort, setSort] = useState<'strength' | 'name'>('strength')
  const [size, setSize] = useState<'all' | 'Powerhouse' | 'Strong start' | 'Modest start' | 'Small start'>('all')
  const filtered = nations
    .filter(({ r, score }) => r.name.toLowerCase().includes(query.toLowerCase()) && (size === 'all' || nationTier(score) === size))
    .sort((a, b) => (sort === 'name' ? a.r.name.localeCompare(b.r.name) : b.score - a.score))
  const pick = selected ? map.regions[selected] : null
  useEffect(() => {
    // Turn the globe to the nation you picked, so you can see where you will play.
    const region = selected ? map.regions[selected] : null
    if (region) globeBridge.api?.pointOfView({ lat: region.lat, lng: region.lng, altitude: 1.8 }, 700)
  }, [selected, map])
  const tier = nationTier
  const pickTier = pick ? nationTier(nationScore(pick)) : null
  const suggested = pickTier ? suggestedDifficulty(pickTier) : null
  const chooseScenario = (def: ScenarioDef, playAs: boolean) => {
    setScenario(def.id)
    setScenarioOpen(false)
    // A scenario suggests its nation and rivals; picking it never overrides a nation already chosen unless asked to.
    if (def.id !== STANDARD_SCENARIO && (playAs || !selected)) {
      selectRegion(def.recommended.nation)
      setDifficulty(def.recommended.difficulty)
    }
  }

  return (
    <>
    <div className="absolute inset-0 z-30 pointer-events-none">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="setup-title absolute top-8 left-1/2 -translate-x-1/2 text-center w-[min(580px,90vw)]">
        <p className="text-[13px] font-medium text-white/50">January 2026</p>
        <h1 className="text-[40px] font-semibold tracking-tight text-white mt-1">Worlds of Others</h1>
        <p className="setup-blurb mt-2 text-[15px] text-white/85">Pick a nation, turn by turn or live. You win by holding every country in the world, yours or puppets of yours.</p>
      </motion.div>

      <motion.div initial={{ x: -24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.32, delay: 0.05, ease: [0.22, 1, 0.36, 1] }} className="setup-list glass pointer-events-auto absolute left-6 top-36 bottom-6 w-[380px] rounded-[22px] flex flex-col overflow-hidden">
        <div className="setup-head p-5 border-b border-white/10">
          <div className="setup-head-title text-[17px] font-semibold tracking-tight">Choose a nation</div>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search, or click the globe"
            className="field mt-3 w-full px-3 py-2 text-[14px]"
          />
          <div className="setup-chips mt-2.5 flex flex-wrap gap-1" role="radiogroup" aria-label="How strong a start">
            {(['all', 'Powerhouse', 'Strong start', 'Modest start', 'Small start'] as const).map((k) => (
              <button key={k} role="radio" aria-checked={size === k} className={`btn px-2 py-1 text-[12px] ${size === k ? 'btn-primary' : 'btn-quiet'}`} onClick={() => setSize(k)}>
                {k === 'all' ? 'All' : k.replace(' start', '')}
              </button>
            ))}
            <button className="btn btn-quiet px-2 py-1 text-[12px] ml-auto" onClick={() => setSort(sort === 'strength' ? 'name' : 'strength')} title="Change the order of the list">
              {sort === 'strength' ? 'Strongest first' : 'A to Z'}
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto scroll-thin p-2">
          {filtered.map(({ r, score }) => (
            <button
              key={r.id}
              onClick={() => selectRegion(r.id)}
              className={`w-full text-left rounded-xl px-3 py-2 flex items-center justify-between transition-colors ${selected === r.id ? 'bg-white/12' : 'hover:bg-white/6'}`}
            >
              <span className="font-semibold">{r.name}</span>
              <span className="text-xs text-white/70">{tier(score)}</span>
            </button>
          ))}
        </div>
      </motion.div>

      <motion.div initial={{ x: 24, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.32, delay: 0.1, ease: [0.22, 1, 0.36, 1] }} className="setup-card glass pointer-events-auto absolute right-6 bottom-6 w-[400px] rounded-[22px] flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto scroll-thin p-5 space-y-4">
        {pick ? (
          <div>
            <div className="label">{tier(nationScore(pick))}</div>
            <h2 className="text-[28px] font-semibold tracking-tight mt-1">{pick.name}</h2>
            <div className="grid grid-cols-3 gap-2 mt-3 text-center">
              <div className="inset-card py-2">
                <div className="label">People</div>
                <div className="font-semibold">{pick.basePopulation.toFixed(1)}m</div>
              </div>
              <div className="inset-card py-2">
                <div className="label">Industry</div>
                <div className="font-semibold">{Math.round(pick.development * 100)}</div>
              </div>
              <div className="inset-card py-2">
                <div className="label">Land</div>
                <div className="font-semibold">{TERRAIN[pick.terrain].name}</div>
              </div>
            </div>
            <div className="text-xs text-white/70 mt-2">
              {pick.neighbors.length} land borders · {pick.seaLanes.length} sea lanes · {pick.coastal ? 'coastal' : 'landlocked'}
            </div>
          </div>
        ) : (
          <p className="text-white/55 text-[14px]">Pick a nation from the list, or click any country on the globe.</p>
        )}
        <div>
          <div className="label mb-1.5">Scenario</div>
          <button
            className="w-full text-left rounded-xl p-2.5 border border-white/10 bg-white/8 hover:bg-white/12"
            onClick={() => setScenarioOpen(true)}
            aria-haspopup="dialog"
            data-testid="scenario-button"
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-[14px] font-semibold">{scenarioDef.title}</span>
              <span className="text-[12px] text-[#64a8ff] shrink-0">{standard ? 'Choose' : 'Change'}</span>
            </span>
            <span className="block text-[12px] text-white/75 leading-snug">{scenarioDef.tagline}</span>
          </button>
        </div>
        <div>
          <div className="label mb-1.5">How you win</div>
          <p className="text-[13px] text-white/75 leading-snug">
            {standard
              ? 'Hold the whole world: every country yours, or a puppet of yours. It takes a long time. Wars need a reason, so you work through spies, allies and the news.'
              : `${scenarioDef.goalText} Wars still need a reason.`}
          </p>
        </div>
        <div>
          <div className="label mb-2">How time passes</div>
          <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Game mode">
            {(
              [
                ['turns', 'Turns', 'Plan a month, then press Next turn. Everything happens at once.'],
                ['live', 'Live', 'Time flows by itself. Armies march across the globe and fight when they arrive. Pause any time.'],
              ] as const
            ).map(([id, name, text]) => (
              <button
                key={id}
                role="radio"
                aria-checked={mode === id}
                onClick={() => setMode(id)}
                className={`rounded-xl p-2.5 text-left border ${mode === id ? 'border-[#0a84ff] bg-[#0a84ff]/20' : 'border-white/10 bg-white/8 hover:bg-white/12'}`}
              >
                <div className="text-[14px] font-semibold">{name}</div>
                <div className="text-[12px] text-white/75 leading-snug">{text}</div>
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="label mb-2">Rivals</div>
          <div className="grid gap-1.5" role="radiogroup" aria-label="Rival skill" aria-describedby={suggested ? 'difficulty-hint' : undefined}>
            {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
              <button
                key={d}
                role="radio"
                aria-checked={difficulty === d}
                onClick={() => setDifficulty(d)}
                className={`rounded-xl p-2.5 text-left border ${difficulty === d ? 'border-[#0a84ff] bg-[#0a84ff]/20' : 'border-white/10 bg-white/8 hover:bg-white/12'}`}
              >
                <div className="text-[14px] font-semibold">
                  {DIFFICULTY[d].name}
                  {suggested === d && <span className="chip chip-blue ml-2 !py-0 text-[11px]">Suggested</span>}
                </div>
                <div className="text-[12px] text-white/75 leading-snug">{DIFFICULTY[d].description}</div>
              </button>
            ))}
          </div>
          {pickTier && suggested && (
            <p id="difficulty-hint" className="mt-1.5 text-[12px] text-white/75 leading-snug" title={difficultyReason(pickTier)}>
              {difficultyHint(pickTier, DIFFICULTY[suggested].name)}
            </p>
          )}
        </div>
        <details className="text-[13px] text-white/55">
          <summary className="cursor-pointer">Advanced</summary>
          <div className="mt-2 flex items-center gap-2">
            <span>World seed</span>
            <input type="number" value={seed} onChange={(e) => setSeed(Math.floor(+e.target.value) || 0)} className="field w-28 px-2 py-1" />
            <button className="text-[12px] text-[#64a8ff]" onClick={() => setSeed(Math.floor(Math.random() * 1e6))}>
              New seed
            </button>
          </div>
        </details>
        </div>
        <div className="setup-foot border-t border-white/10 p-4 space-y-2.5">
        <div className="flex gap-2">
          {hasSave && (
            <button className="btn flex-1 py-2" onClick={loadGame}>
            <span className="block leading-tight">Continue</span>
            {saved && (
              <span className="block text-[12px] font-medium text-white/75 leading-tight mt-0.5">
                {saved.nation}, {saved.date}
                {saved.live ? ' (live)' : ''}
              </span>
            )}
          </button>
          )}
          <button className="btn btn-primary flex-[2] py-3 text-[15px]" disabled={!pick} onClick={() => {
              if (!pick) return
              const start = () => {
                newGame({ playerRegionId: pick.id, seed, difficulty, mode, ...(standard ? {} : { scenario }) })
                // The first game opens on how it works. Closing the window remembers that it was seen.
                if (!useGame.getState().settings.seenHelp) useGame.getState().setHelp(true)
              }
              if (!hasSave) return start()
              askConfirm({
                title: `Start a new game as ${pick.name}?`,
                text: `Continue will open the new game from now on. ${saved ? `Your game as ${saved.nation}, ${saved.date},` : 'Your current game'} is kept under Load game, in the automatic backups.`,
                label: 'Start new game',
                run: start,
              })
            }}
          >
            Start game
          </button>
        </div>
        <div className="flex gap-2">
          <button className="btn flex-1 py-2.5 text-[14px]" data-menu-settings onClick={() => setSettingsOpen(true)}>
            Settings
          </button>
          <button className="btn flex-1 py-2.5 text-[14px]" onClick={() => setLoadOpen(true)}>
            Load game
          </button>
          <button className="btn flex-1 py-2.5 text-[14px]" onClick={() => setOnlineOpen(true)}>
            Play with friends
          </button>
        </div>
        <p className="text-[12px] text-white/65 leading-snug">{mode === 'live' ? 'Every other nation is a rival, acting as the days pass. Live games are for one player; playing with friends online uses turns.' : 'Every other nation is a rival. They act when you press Next turn. Playing with friends? Everyone presses Ready instead.'}</p>
        </div>
      </motion.div>
    </div>
      {settingsOpen && <MenuSettings onClose={() => setSettingsOpen(false)} />}
      {loadOpen && <LoadGame onClose={() => setLoadOpen(false)} />}
      {onlineOpen && <OnlineEntry onClose={() => setOnlineOpen(false)} />}
      {scenarioOpen && <ScenarioPicker current={scenario} nation={selected} onPick={chooseScenario} onClose={() => setScenarioOpen(false)} />}
    </>
  )
}
