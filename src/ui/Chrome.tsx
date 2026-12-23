import { dayDate, isLive } from '../engine/calendar'
import { AnimatePresence, motion } from 'framer-motion'
import { turnDate } from '../engine/helpers'
import { describeOrder } from '../engine/resolveTurn'
import { getWorld } from '../map/world'
import { useGame, type ReportDelta } from '../store'
import { AdviceList } from './Briefing'
import { fmt, signed, useAdvice, usePlayerView } from './hooks'
import { Modal } from './Modal'

/** The desk rail (and the phone's bottom bar). It lives in Nav.tsx and is built from the registry in registry.ts. */
export { NavRail } from './Nav'

export function OrdersTray() {
  const view = usePlayerView()
  const removeOrder = useGame((s) => s.removeOrder)
  // A live day hands the store a fresh empty undo list, so read what the tray shows, not the list.
  const undoCount = useGame((s) => s.undoStack.length)
  const undoLabel = useGame((s) => s.undoStack[s.undoStack.length - 1]?.label)
  const undo = useGame((s) => s.undo)
  // The message about the last order offers Undo too: one at a time is enough.
  const offered = useGame((s) => s.toasts.some((t) => t.action?.label === 'Undo'))
  if (!view || (view.orders.length === 0 && (undoCount === 0 || offered))) return null
  const { game, orders } = view
  const { map } = getWorld()
  return (
    <motion.div className="orders-tray absolute bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[min(70vw,820px)]" role="region" aria-label="Orders" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}>
      <div className="surface rounded-full px-3 py-1.5 flex items-center gap-2 overflow-x-auto scroll-thin">
        {undoCount > 0 && !offered && (
          <button className="tray-chip whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-semibold bg-[#0a84ff]/25 text-[#9fd0ff] hover:bg-[#0a84ff]/40" onClick={undo} title={`Undo: ${undoLabel} (Ctrl+Z)`} aria-label={`Undo ${undoLabel}`}>
            ↶ Undo
          </button>
        )}
        {orders.length > 0 && <span className="label whitespace-nowrap px-1">{isLive(game) ? `On ${dayDate(game.turn + 1, 0)}` : 'Next turn'}</span>}
        <AnimatePresence initial={false}>
          {orders.map((o, i) => (
            <motion.button
              key={`${i}-${describeOrder(game, map, o)}`}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.14 }}
              onClick={() => removeOrder(i)}
              className={`tray-chip whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-medium hover:line-through ${o.type === 'attack' && o.auto ? 'bg-[#30d158]/20 text-[#9bf0b1]' : 'bg-white/10 text-white/90'}`}
              title={o.type === 'attack' && o.auto ? 'Planned by AI Battle Command. Click to cancel it.' : 'Click to cancel'}
              aria-label={`Cancel order: ${describeOrder(game, map, o)}`}
            >
              {describeOrder(game, map, o)}
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

export function Toasts() {
  const toasts = useGame((s) => s.toasts)
  const dismiss = useGame((s) => s.dismissToast)
  return (
    <div className="toast-region" aria-live="polite" aria-atomic="false">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout="position"
            initial={{ x: 32, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 32, opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={`toast pointer-events-auto surface rounded-2xl pl-4 pr-1.5 py-2.5 text-[14px] max-w-sm flex items-start gap-2 ${t.tone === 'error' ? 'text-[#ff8a84]' : t.tone === 'success' ? 'text-[#6eeb8a]' : ''}`}
          >
            <span className="toast-mark" aria-hidden>
              {t.tone === 'error' ? '!' : t.tone === 'success' ? '\u2713' : 'i'}
            </span>
            <span className="flex-1 min-w-0 py-0.5">{t.text}</span>
            {t.action && (
              <button
                className="shrink-0 btn btn-quiet toast-action"
                onClick={() => {
                  t.action?.run()
                  dismiss(t.id)
                }}
              >
                {t.action.label}
              </button>
            )}
            <button className="shrink-0 w-8 h-8 rounded-full text-white/60 hover:text-white hover:bg-white/10 text-[18px] leading-none" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
              ×
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

function DeltaCell({ d }: { d: ReportDelta }) {
  const digits = d.digits ?? 0
  const change = d.after - d.before
  const flat = Math.abs(change) < (digits ? 0.05 : 0.5)
  return (
    <div className="inset-card py-2 px-2 text-center">
      <div className="label">{d.label}</div>
      <div className="text-[17px] font-semibold tabular-nums">
        {fmt(d.after, digits)}
        {d.suffix}
      </div>
      <div className={`text-[12px] font-semibold tabular-nums ${flat ? 'text-white/60' : change > 0 ? 'text-[#6eeb8a]' : 'text-[#ff8a84]'}`}>{flat ? 'no change' : `${signed(change, digits)}${d.suffix ?? ''}`}</div>
    </div>
  )
}

/** The monthly report: what the month did to you, and what the advisor would do next. */
export function TurnSummary() {
  const summary = useGame((s) => s.summary)
  const fxBusy = useGame((s) => s.fxQueue.length > 0)
  const eventPending = useGame((s) => !!s.game?.pendingEvent)
  const outcome = useGame((s) => s.game?.outcome)
  const dismiss = useGame((s) => s.dismissSummary)
  const advice = useAdvice(3)
  if (!summary || fxBusy || outcome !== 'playing') return null
  return (
    <Modal
      title={`${turnDate(summary.turn)} is over`}
      kicker="Monthly report"
      onClose={dismiss}
      wide
      footer={
        <button className="btn btn-primary px-5 py-2.5 text-[15px]" data-autofocus onClick={dismiss}>
          {eventPending ? 'Continue' : `Start ${turnDate(summary.turn + 1)}`}
        </button>
      }
    >
      <div className="report-grid">
        <div className="space-y-5">
          <section>
            <h3 className="text-[15px] font-semibold mb-2">Your country</h3>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {summary.deltas.map((d) => (
                <DeltaCell key={d.label} d={d} />
              ))}
            </div>
          </section>
          {summary.battles.length > 0 && (
            <section>
              <h3 className="text-[15px] font-semibold mb-2">Battles</h3>
              <ul className="space-y-1.5">
                {summary.battles.map((b, i) => (
                  <li key={i} className={`text-[15px] border-l-2 pl-3 ${b.good ? 'border-[#30d158] text-white/90' : 'border-[#ff453a] text-white/90'}`}>
                    {b.text}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {summary.lines.length > 0 && (
            <section>
              <h3 className="text-[15px] font-semibold mb-2">News at home</h3>
              <ul className="space-y-1.5">
                {summary.lines.map((line, i) => (
                  <li key={i} className="text-[15px] text-white/85 border-l-2 border-white/20 pl-3">
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {summary.world.length > 0 && (
            <section>
              <h3 className="text-[15px] font-semibold mb-2">The world</h3>
              <ul className="space-y-1.5">
                {summary.world.map((line, i) => (
                  <li key={i} className="text-[14px] text-white/75 border-l-2 border-white/15 pl-3">
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        {!eventPending && (
          <section>
            <h3 className="text-[15px] font-semibold mb-2">This month</h3>
            <AdviceList items={advice} compact />
          </section>
        )}
      </div>
    </Modal>
  )
}
