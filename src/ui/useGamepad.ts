import { geoContains } from 'd3-geo'
import { useEffect, useState } from 'react'
import { gameAudio } from '../audio/audio'
import { isLive } from '../engine/calendar'
import { getWorld } from '../map/world'
import { useGame } from '../store'
import { globeBridge } from './globeBridge'
import { createRepeat, direction, nextBox, PAD, stick, type Dir, type PadButton } from './gamepad'
import { regCtxOf } from './regCtx'
import { navDesks, visibleTabs } from './registry'

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled):not([type="file"]), select:not(:disabled), textarea:not(:disabled), summary, [role="tab"], [tabindex="0"]'

/** The window on top if there is one, else the whole page. */
const scope = (): ParentNode => [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].at(-1) ?? document

function reachable(): HTMLElement[] {
  return [...scope().querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => {
    // Badges on the globe are for the pointer: Y picks the country under the mark.
    if (el.classList.contains('presence-badge') || el.closest('[aria-hidden="true"], [inert]')) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'
  })
}

function focus(el: HTMLElement | undefined) {
  if (!el) return
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

/** Sends a key to where the game already listens, so a button on the pad does exactly what the key does. */
function press(key: string, target: EventTarget = document.body) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

/** Moves a slider or a list one step sideways. False when the control has no such thing. */
function nudge(el: Element | null, dir: Dir): boolean {
  if (dir !== 'left' && dir !== 'right') return false
  const by = dir === 'right' ? 1 : -1
  if (el instanceof HTMLInputElement && el.type === 'range') {
    // Through the native setter, so React sees the change as it sees a drag.
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    const step = Number(el.step) || 1
    set.call(el, String(Math.min(Number(el.max || 100), Math.max(Number(el.min || 0), Number(el.value) + step * by))))
    el.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  }
  if (el instanceof HTMLSelectElement) {
    const to = Math.min(el.options.length - 1, Math.max(0, el.selectedIndex + by))
    if (to === el.selectedIndex) return true
    const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!
    set.call(el, el.options[to].value)
    el.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }
  return false
}

function move(dir: Dir) {
  const now = document.activeElement
  const all = reachable()
  if (!(now instanceof HTMLElement) || !all.includes(now)) {
    // Nothing is chosen yet: start on the main thing to press.
    const main = scope().querySelector<HTMLElement>('[data-autofocus]:not(:disabled), .hud-next button:not(:disabled), .live-controls button:not(:disabled), .setup-list .overflow-y-auto button')
    return focus(main ?? all[0])
  }
  if (nudge(now, dir)) return
  const others = all.filter((el) => el !== now)
  focus(others[nextBox(now.getBoundingClientRect(), others.map((el) => el.getBoundingClientRect()), dir)])
}

function pickCountry() {
  const api = globeBridge.api
  if (!api) return
  const at = api.toGlobeCoords(window.innerWidth / 2, window.innerHeight / 2)
  if (!at) return
  const hit = getWorld().features.find((f) => geoContains(f, [at.lng, at.lat]))
  if (hit) useGame.getState().selectRegion(hit.properties.regionId)
}

let lastDesk = 0
function cycle(by: 1 | -1) {
  const st = useGame.getState()
  if (!st.game || scope() !== document) return
  const ctx = regCtxOf(st.game, st.orders)
  if (st.panel !== 'none' && visibleTabs(st.panel, ctx).length > 1) return press(by === 1 ? ']' : '[')
  const desks = navDesks(ctx)
  const open = desks.findIndex((d) => d.id === st.panel)
  const to = open < 0 ? lastDesk : (open + by + desks.length) % desks.length
  lastDesk = to
  st.setPanel(desks[Math.min(to, desks.length - 1)].id)
}

function onButton(b: PadButton) {
  const st = useGame.getState()
  if (b === 'a') {
    const el = document.activeElement
    if (el instanceof HTMLElement && el !== document.body && !(el instanceof HTMLInputElement && el.type === 'range')) el.click()
  } else if (b === 'b') press('Escape', document.activeElement ?? document.body)
  else if (b === 'x') press(st.game && isLive(st.game) ? ' ' : 'Enter')
  else if (b === 'y') {
    if (scope() === document) pickCountry()
  } else if (b === 'lb') cycle(-1)
  else if (b === 'rb') cycle(1)
  else if (b === 'start') {
    if (st.game) {
      if (scope() === document) st.setPanel('settings')
    } else if (scope() === document) document.querySelector<HTMLElement>('[data-menu-settings]')?.click()
  } else if (b === 'back') press('?')
}

/** Reads a connected controller on every frame and plays with it. Returns whether one was the last thing used. */
export function useGamepad(): boolean {
  const [active, setActive] = useState(false)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return
    let raf = 0
    let last = 0
    let using = false
    const repeat = createRepeat()
    const held = new Map<number, Set<number>>()
    const mark = (on: boolean) => {
      if (using === on) return
      using = on
      if (on) document.documentElement.dataset.input = 'pad'
      else delete document.documentElement.dataset.input
      setActive(on)
    }
    const frame = (now: number) => {
      const pads = navigator.getGamepads().filter((p): p is Gamepad => !!p && p.connected)
      raf = pads.length ? requestAnimationFrame(frame) : 0
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!document.hasFocus()) return
      let dir: Dir | null = null
      for (const pad of pads) {
        const was = held.get(pad.index) ?? new Set()
        const is = new Set<number>()
        pad.buttons.forEach((b, i) => b.pressed && is.add(i))
        held.set(pad.index, is)
        for (const i of is) {
          if (was.has(i)) continue
          mark(true)
          gameAudio.unlock()
          const name = (Object.keys(PAD) as PadButton[]).find((k) => PAD[k] === i)
          if (name) onButton(name)
        }
        dir ??= direction(pad)
        const x = stick(pad.axes[2])
        const y = stick(pad.axes[3])
        const zoom = (pad.buttons[PAD.lt]?.value ?? 0) - (pad.buttons[PAD.rt]?.value ?? 0)
        const api = globeBridge.api
        if (api && (x || y || Math.abs(zoom) > 0.05) && scope() === document) {
          mark(true)
          const pov = api.pointOfView()
          const speed = 55 * Math.min(1.6, 0.35 + pov.altitude * 0.45) * dt
          api.pointOfView({ lat: Math.max(-85, Math.min(85, pov.lat - y * speed)), lng: pov.lng + x * speed, altitude: Math.max(0.35, Math.min(4, pov.altitude * (1 + zoom * 1.3 * dt))) }, 0)
        }
      }
      const step = repeat(dir, now)
      if (step) {
        mark(true)
        move(step)
      }
    }
    const start = () => {
      if (!raf) raf = requestAnimationFrame(frame)
    }
    // A hand on the mouse or the keyboard takes over again. The keys the pad sends itself do not count.
    const other = (e: Event) => {
      if (e.isTrusted) mark(false)
    }
    window.addEventListener('gamepadconnected', start)
    window.addEventListener('pointermove', other, { passive: true })
    window.addEventListener('keydown', other, true)
    start()
    return () => {
      cancelAnimationFrame(raf)
      mark(false)
      window.removeEventListener('gamepadconnected', start)
      window.removeEventListener('pointermove', other)
      window.removeEventListener('keydown', other, true)
    }
  }, [])
  return active
}
