import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { maxWars, turnDate } from '../engine/helpers'
import { worldTension } from '../engine/crises'
import { controlled, goalProgress, goalSentence } from '../engine/victory'
import { getWorld } from '../map/world'
import { Tip } from './bits'
import { tierSpec } from '../data/empire'
import { useGame } from '../store'
import { fmt, signed, useAdvice, usePlayerView } from './hooks'
import { HelpIcon, NewsIcon, SettingsIcon } from './icons'
import { SearchIcon } from './navIcons'
import { IncomingChip, IncomingMissilesChip, LiveControls, LiveDate, MonthBar, NukeChip } from './LiveControls'
import { SpaceChip } from './SpaceChip'
import { EventChip } from './EventModal'
import { OnlinePeople, OnlineStatus } from './Online'
import { isLive } from '../engine/calendar'

/** Eases a displayed number toward `value` instead of snapping. */
function useTweenedNumber(value: number, ms = 520): number {
  const reduced = useGame((s) => s.settings.reducedMotion)
  const [shown, setShown] = useState(value)
  const shownRef = useRef(value)
  useEffect(() => {
    if (reduced) {
      shownRef.current = value
      return
    }
    const from = shownRef.current
    if (from === value) return
    const start = performance.now()
    let raf = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / ms)
      const v = from + (value - from) * (1 - (1 - t) ** 3)
      shownRef.current = v
      setShown(v)
      if (t < 1) raf = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(raf)
  }, [value, ms, reduced])
  return reduced ? value : shown
}

function Tweened({ value, format }: { value: number; format: (v: number) => string }) {
  return <>{format(useTweenedNumber(value))}</>
}

/** A short-lived "+12" that floats off a number whenever it changes. */
function DeltaFlash({ value, format }: { value: number; format: (v: number) => string }) {
  const [prev, setPrev] = useState(value)
  const [flash, setFlash] = useState<{ id: number; d: number } | null>(null)
  if (value !== prev) {
    setPrev(value)
    if (Math.abs(value - prev) >= 0.5) setFlash({ id: (flash?.id ?? 0) + 1, d: value - prev })
  }
  return (
    <AnimatePresence>
      {flash && (
        <motion.span
          key={flash.id}
          initial={{ opacity: 1, y: 0 }}
          animate={{ opacity: 0, y: -16 }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          onAnimationComplete={() => setFlash((f) => (f?.id === flash.id ? null : f))}
          className={`absolute left-3 -top-1 text-[11px] font-semibold pointer-events-none ${flash.d > 0 ? 'text-[#30d158]' : 'text-[#ff6961]'}`}
        >
          {flash.d > 0 ? '+' : '-'}
          {format(Math.abs(flash.d))}
        </motion.span>
      )}
    </AnimatePresence>
  )
}

const whole = (v: number) => fmt(v)

function Resource({
  label,
  value,
  amount,
  format = whole,
  suffix,
  delta,
  warn = false,
  children,
}: {
  label: string
  value?: string
  amount?: number
  format?: (v: number) => string
  suffix?: string
  delta?: string
  warn?: boolean
  children?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const deltaNeg = delta?.startsWith('-')
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <div
        tabIndex={0}
        role="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        className="relative flex flex-col items-start px-3 py-1.5 rounded-xl hover:bg-white/8 cursor-default min-w-[76px]"
      >
        <span className="label">{label}</span>
        <span className={`text-[15px] font-semibold tabular-nums tracking-tight ${warn ? 'text-[#ff6961]' : 'text-white'}`}>
          {value}
          {amount !== undefined && <Tweened value={amount} format={format} />}
          {suffix}
        </span>
        {delta && <span className={`text-[11px] font-semibold tabular-nums ${deltaNeg || warn ? 'text-[#ff6961]' : 'text-[#30d158]'}`}>{delta}</span>}
        {amount !== undefined && <DeltaFlash value={amount} format={format} />}
      </div>
      {open && children && (
        <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="surface absolute top-full left-0 mt-2 w-72 rounded-2xl p-3 text-[14px] z-50 space-y-1">
          {children}
        </motion.div>
      )}
    </div>
  )
}

const Row = ({ k, v, warn }: { k: string; v: string; warn?: boolean }) => (
  <div className="flex justify-between gap-4">
    <span className="text-white/65">{k}</span>
    <span className={warn ? 'text-[#ff6961]' : 'text-white'}>{v}</span>
  </div>
)

export function HUD() {
  const view = usePlayerView()
  const fxBusy = useGame((s) => s.fxQueue.length > 0)
  const reduced = useGame((s) => s.settings.reducedMotion)
  const endTurn = useGame((s) => s.playTurn)
  const resolving = useGame((s) => s.resolving)
  const setReady = useGame((s) => s.setReady)
  const online = useGame((s) => (s.online?.status === 'playing' ? s.online : null))
  const setPanel = useGame((s) => s.setPanel)
  const setHelp = useGame((s) => s.setHelp)
  const setPalette = useGame((s) => s.setPalette)
  const panel = useGame((s) => s.panel)
  const top = useAdvice(1)[0]
  const wrap = useRef<HTMLDivElement>(null)
  const has = !!view
  // Desks, cards and docks sit below the top bar: tell the stylesheet how tall it really is, whatever the screen and mode.
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const root = document.documentElement
    // The bar is scaled with the rest of the interface; the desks below it are scaled too, so they measure in unscaled units.
    const set = () => root.style.setProperty('--hud-h', `${Math.ceil(el.getBoundingClientRect().height / (parseFloat(root.style.getPropertyValue('--ui-scale')) || 1))}px`)
    set()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty('--hud-h')
    }
  }, [has])
  if (!view) return null
  const { game, player, econ, committed, orders } = view
  const live = isLive(game)
  const held = controlled(game, player.id)
  const lands = Object.keys(game.regions).length
  const classic = game.settings.goal === 'classic'
  const goalFill = goalProgress(game, getWorld().map, player.id)
  const tension = worldTension(game)
  const standing = Math.round(game.infamy[player.id] ?? 0)
  const warLimit = maxWars(game, player.id)
  const watching = !!online && game.eliminated.includes(game.playerId)
  const waiting = !!online && online.ready.includes(game.playerId)
  const blocked = !!game.pendingEvent || fxBusy || game.outcome !== 'playing' || watching
  const label = game.pendingEvent ? 'Decide first' : resolving ? 'Playing the month…' : fxBusy ? 'Battle playing' : watching ? 'Watching' : online ? (waiting ? 'Waiting for others' : 'Ready') : 'Next turn'
  const civic = econ.buildings.civic

  return (
    <div ref={wrap} className="hud-wrap absolute top-0 inset-x-0 z-30 p-3 pointer-events-none">
      <div className="hud-row">
        <div className="glass rounded-2xl px-4 py-2.5 pointer-events-auto flex items-center gap-3 min-w-56">
          <div className="w-1.5 self-stretch rounded-full" style={{ background: player.color }} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[15px] font-semibold tracking-tight truncate">{player.name}</div>
              <div className="flex items-center gap-0.5 -mr-1.5">
                <button className="hud-icon" aria-label="Search everything (Ctrl+K)" title="Jump to anything (Ctrl+K or /)" onClick={() => setPalette(true)}>
                  <SearchIcon />
                </button>
                <button className="hud-icon" aria-label="News (N)" title="News (N)" aria-pressed={panel === 'log'} onClick={() => setPanel('log')}>
                  <NewsIcon />
                </button>
                <button className="hud-icon" aria-label="How the game works (?)" title="How the game works and every key (?)" onClick={() => { useGame.getState().setHelpTab('guide'); setHelp(true) }}>
                  <HelpIcon />
                </button>
                <button className="hud-icon" aria-label="Settings" title="Settings" aria-pressed={panel === 'settings'} onClick={() => setPanel('settings')}>
                  <SettingsIcon />
                </button>
              </div>
            </div>
            <div className="relative">
            <div className="text-[13px] text-white/70 h-5 overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={game.turn}
                  initial={reduced ? false : { y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { y: -8, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  {live ? <LiveDate /> : `Turn ${game.turn} · ${turnDate(game.turn)}`}
                </motion.div>
              </AnimatePresence>
            </div>
            {live && (
              <div className="absolute inset-x-0 bottom-0">
                <MonthBar />
              </div>
            )}
            </div>
            <div className="hud-sub mt-1.5 space-y-1">
              <div className="flex items-center justify-between gap-3 text-[12px] text-white/70 tabular-nums">
                <span>
                  <button className="touch-pad underline-offset-2 hover:underline text-white/85" onClick={() => setPanel('empire')} title={`You are a ${tierSpec(player.tier).name}. Open the Empire desk to see what it opens up.`}>
                    {tierSpec(player.tier).name}
                  </button>{' '}
                  ·{' '}
                  <Tip text={`${classic ? `Win by being first to ${goalSentence(game)}.` : `Win by holding all ${lands} countries, yours or puppets of yours.`} World tension ${tension}: wars, crises and aggression raise it. Your reputation for aggression is ${standing}; it fades with time. You lose if ${player.name} is wiped out.`}>
                    World {held}/{lands}
                  </Tip>{' '}
                  · Wars {econ.warBills.length}/{warLimit}
                </span>
                <span className={tension >= 50 ? 'text-[#ff8a84]' : ''}>Tension {tension}</span>
              </div>
              <div className="h-1 w-full min-w-24 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-[#0a84ff] transition-[width] duration-700 ease-out" style={{ width: `${Math.min(100, goalFill * 100)}%` }} />
              </div>
            </div>
          </div>
        </div>

        <div className="hud-resources glass rounded-2xl px-1.5 py-1 pointer-events-auto flex flex-wrap items-stretch">
          <Resource label="Soldiers" amount={player.militaryPool - committed.manpower} suffix="k" delta={`${signed(econ.militaryRegen, 0)}k`}>
            <Row k="Civilians" v={`${fmt(econ.civilianManpower, 1)} million`} />
            <Row k="Soldiers ready" v={`${fmt(player.militaryPool - committed.manpower)}k`} />
            <Row k="New soldiers / limit" v={`${fmt(econ.militaryRegen)}k / ${fmt(econ.militaryCap)}k`} />
            <Row k="Draft" v={`${Math.round(view.pendingPolicy.draftRate * 100)}%`} />
            <Row k="People at work" v={`${Math.round(econ.laborRatio * 100)}%`} warn={econ.laborRatio < 0.95} />
            <p className="text-[13px] text-white/65 pt-1">The draft turns civilians into soldiers. Fewer workers means less money, food, and factory output.</p>
          </Resource>
          <Resource label="Money" amount={player.resources.capital - committed.capital} delta={signed(econ.netCapital)} warn={player.inDebt}>
            <Row k="Taxes" v={signed(econ.taxIncome)} />
            <Row k="Factories" v={signed(econ.factoryIncome)} />
            <Row k="Trade" v={signed(econ.tradeIncome)} />
            <Row k="Upkeep" v={signed(-econ.upkeep)} warn />
            {econ.corporateIncome !== 0 && <Row k="Business tax and banks" v={signed(econ.corporateIncome)} />}
            {econ.interest > 0 && <Row k="Interest on bonds" v={signed(-econ.interest)} warn />}
            {econ.warBills.length > 0 && <Row k={`War bills (${econ.warBills.length} of ${warLimit})`} v={signed(-econ.warBillTotal)} warn />}
            <Row k={live ? 'Waiting for the 1st' : 'Waiting for next turn'} v={fmt(-committed.capital)} />
            {player.inDebt && <p className="text-[13px] text-[#ff6961]">In debt. Stability is falling.</p>}
          </Resource>
          <Resource label="Food" amount={player.resources.food} delta={signed(econ.netFood)} warn={player.foodShortage || econ.netFood < 0}>
            <Row k="Grown" v={signed(econ.foodProduction)} />
            <Row k="Eaten" v={signed(-econ.foodConsumption)} warn />
            <Row k="Farm levels" v={`${econ.buildings.farm}`} />
            {player.foodShortage && <p className="text-[13px] text-[#ff6961]">Shortage: your military fights at reduced strength.</p>}
          </Resource>
          <Resource label="Influence" amount={player.resources.pp - committed.pp} delta={signed(econ.ppGain)}>
            <Row k="Civic hall levels" v={`${civic}`} />
            <p className="text-[13px] text-white/65">Spend influence to declare war, pass laws, stop rebels, and sign treaties.</p>
          </Resource>
          <Resource label="Research" amount={player.resources.tp - committed.tp} delta={signed(econ.tpGain)}>
            <Row k="University levels" v={`${econ.buildings.university}`} />
            <p className="text-[13px] text-white/65">Spend it in Research. A technology you pick arrives when the month ends.</p>
          </Resource>
          <Resource label="Oil" amount={player.resources.oil} delta={signed(econ.netOil)} warn={player.oilShortage || econ.netOil < 0}>
            <Row k="Pumped" v={signed(econ.oilProduction)} />
            <Row k="Burned by your units" v={signed(-econ.oilUse)} warn />
            {player.oilShortage ? <p className="text-[13px] text-[#ff6961]">Out of oil: tanks, planes and ships fight at 60%.</p> : <p className="text-[13px] text-white/65">Tanks, planes and warships burn it. Buy more on the market in Economy.</p>}
          </Resource>
          <Resource label="Steel" amount={player.resources.steel} delta={signed(econ.steelProduction)}>
            <Row k="Made each month" v={signed(econ.steelProduction)} />
            <p className="text-[13px] text-white/65">Tanks, artillery, planes and warships are built from steel. Factories and mines make it.</p>
          </Resource>
          <Resource label="Goods" amount={player.resources.goods} delta={signed(econ.netGoods)} warn={player.goodsShortage || econ.netGoods < 0}>
            <Row k="Made" v={signed(econ.goodsProduction)} />
            <Row k="Bought by your people" v={signed(-econ.goodsUse)} warn />
            {player.goodsShortage && <p className="text-[13px] text-[#ff6961]">Sold out: people are restless and stability drops.</p>}
          </Resource>
          <Resource label="Stability" amount={player.stability} format={(v) => Math.round(v).toString()} suffix="%" warn={player.stability < 35}>
            <Row k="Heading toward" v={`${Math.round(econ.stabilityTarget)}%`} />
            <Row k="Tax rate" v={`${Math.round(view.pendingPolicy.taxRate * 100)}%`} warn={view.pendingPolicy.taxRate > 0.2} />
            <Row k="War weariness" v={player.warWeariness.toFixed(0)} warn={player.warWeariness > 15} />
            <p className="text-[13px] text-white/65 pt-1">Below 30%, rebels may rise. Low stability reduces everything you produce.</p>
          </Resource>
        </div>

        {live ? (
          <LiveControls />
        ) : (
        <div className="hud-next glass rounded-2xl p-2 pointer-events-auto flex flex-col gap-1 min-w-[168px]">
          <button
            className={`btn btn-primary px-4 py-3 text-[15px] ${blocked || waiting ? '' : 'pulse-cta'}`}
            disabled={blocked}
            aria-busy={resolving}
            onClick={online && waiting ? () => setReady(false) : endTurn}
            title={online ? (waiting ? 'Press to keep planning' : 'Done planning (Enter)') : 'Resolve the month (Enter)'}
          >
            {label}
          </button>
          <div className="px-1 text-center text-[12px] text-white/70">{online ? <OnlineStatus /> : orders.length > 0 ? `${orders.length} order${orders.length === 1 ? '' : 's'} waiting` : 'Enter'}</div>
          {online && <OnlinePeople />}
        </div>
        )}
      </div>
      <div className="pill-stack">
        {online && <EventChip />}
        {live && <NukeChip />}
        {live && <IncomingChip />}
        <SpaceChip />
        {live && <IncomingMissilesChip />}
        {top && top.urgency === 'now' && panel === 'none' && !(live && top.id.startsWith('incoming-')) && (
          <button className="advice-pill pointer-events-auto" onClick={() => setPanel('briefing')} title="Open the Briefing (B)">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: '#ff453a' }} />
            <span className="truncate">{top.title}</span>
            <span className="text-white/65 shrink-0">Briefing ›</span>
          </button>
        )}
      </div>
    </div>
  )
}
