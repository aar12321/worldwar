import { useRef, useState } from 'react'
import type { SaveInfo } from '../save/archive'
import { SLOT_COUNT, peekBackups, peekSlot, useGame } from '../store'
import { Modal } from './Modal'

const when = (t: number) => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '')
const line = (i: SaveInfo) => `${i.nation} · ${i.live ? 'Live' : 'Turns'} · ${i.date} · saved ${when(i.savedAt)}`

/** Hands the player a file. */
function saveFile(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Loading takes the place of the game being played, so it asks first when there is one. */
function useLoad(onLoaded?: () => void) {
  const ask = useGame((s) => s.askConfirm)
  return (what: string, load: () => boolean) => {
    const run = () => {
      if (load()) onLoaded?.()
    }
    const g = useGame.getState().game
    if (!g || g.outcome !== 'playing') return run()
    ask({ title: `Load ${what}?`, text: 'It takes the place of the game you are playing. This month is kept in the automatic backups, so you can come back to it.', label: 'Load', run })
  }
}

function Slots({ canSave, onLoaded }: { canSave: boolean; onLoaded?: () => void }) {
  const saveSlot = useGame((s) => s.saveSlot)
  const loadSlot = useGame((s) => s.loadSlot)
  const ask = useGame((s) => s.askConfirm)
  const load = useLoad(onLoaded)
  const [, bump] = useState(0)
  return Array.from({ length: SLOT_COUNT }, (_, i) => i + 1).map((slot) => {
    const info = peekSlot(slot)
    const write = () => {
      saveSlot(slot)
      bump((n) => n + 1)
    }
    return (
      <div key={slot} className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2">
        <div className="min-w-0 text-[13px]">
          <div className="font-semibold">Slot {slot}</div>
          <div className="text-white/65 truncate">{info ? line(info) : 'Empty'}</div>
        </div>
        <div className="flex gap-1.5 shrink-0">
          {canSave && (
            <button
              className="btn btn-quiet px-3 py-1.5 text-[13px]"
              aria-label={`Save to slot ${slot}`}
              onClick={() => (info ? ask({ title: `Replace slot ${slot}?`, text: `It holds ${info.nation}, ${info.date}. That save is overwritten and cannot be brought back.`, label: 'Replace it', danger: true, run: write }) : write())}
            >
              Save
            </button>
          )}
          <button className="btn btn-quiet px-3 py-1.5 text-[13px]" aria-label={`Load slot ${slot}`} disabled={!info} onClick={() => load(`slot ${slot}`, () => loadSlot(slot))}>
            Load
          </button>
        </div>
      </div>
    )
  })
}

/** The copies the game keeps by itself. `campaign` shows only one game's. */
function Backups({ onLoaded, campaign }: { onLoaded?: () => void; campaign?: string }) {
  const loadBackup = useGame((s) => s.loadBackup)
  const load = useLoad(onLoaded)
  const list = peekBackups().filter((b) => !campaign || b.campaign === campaign)
  if (!list.length) return <p className="text-[13px] text-white/65">None yet. The game keeps one at the start of every quarter, and one whenever another game takes its place.</p>
  return (
    <ul className="space-y-1.5">
      {list.map((b) => (
        <li key={b.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/5 px-3 py-2">
          <div className="min-w-0 text-[13px]">
            <div className="font-semibold truncate">
              {b.nation}, {b.date}
            </div>
            <div className="text-white/65 truncate">
              {b.live ? 'Live' : 'Turns'} · kept {when(b.savedAt)}
            </div>
          </div>
          <button className="btn btn-quiet px-3 py-1.5 text-[13px] shrink-0" aria-label={`Load the backup of ${b.nation}, ${b.date}`} onClick={() => load(`${b.nation}, ${b.date}`, () => loadBackup(b.id))}>
            Load
          </button>
        </li>
      ))}
    </ul>
  )
}

function ImportButton({ onLoaded }: { onLoaded?: () => void }) {
  const importSave = useGame((s) => s.importSave)
  const toast = useGame((s) => s.toast)
  const load = useLoad(onLoaded)
  const file = useRef<HTMLInputElement>(null)
  const pick = async (f: File | undefined) => {
    if (!f) return
    if (f.size > 20_000_000) toast('That file is too big to be a save.', 'error')
    else {
      const text = await f.text()
      load(f.name, () => importSave(text))
    }
    if (file.current) file.current.value = ''
  }
  return (
    <>
      <button className="btn btn-quiet py-2 text-[13px]" onClick={() => file.current?.click()}>
        Open a save file
      </button>
      <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Open a save file" onChange={(e) => void pick(e.target.files?.[0])} />
    </>
  )
}

/** In a game: the autosave's state, the slots, the backups, and a way to keep a game as a file or open one from a file. */
export function Saves() {
  const savedAt = useGame((s) => s.savedAt)
  const failed = useGame((s) => s.saveFailed)
  const online = useGame((s) => !!s.online)
  const exportSave = useGame((s) => s.exportSave)
  if (online) return <p className="text-[13px] text-white/60">Online games are saved after every month on each player's device, in their own list under Play with friends. They are not part of these slots.</p>

  const download = () => {
    const text = exportSave()
    const g = useGame.getState().game
    if (text) saveFile(`worlds-of-others-${(g?.nations[g.playerId]?.name ?? 'game').toLowerCase().replace(/\W+/g, '-')}-turn-${g?.turn ?? 0}.json`, text)
  }

  return (
    <div className="space-y-2.5">
      <div className="label pt-2">Saves</div>
      <p className={`text-[13px] ${failed ? 'text-[#ff8a84]' : 'text-white/65'}`}>
        {failed ? 'The last save failed: storage is full or blocked. Save the game to a file to keep it.' : savedAt ? `The game saved itself at ${new Date(savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}.` : 'The game saves itself after you stop clicking.'}
      </p>
      <Slots canSave />
      <div className="grid grid-cols-2 gap-2">
        <button className="btn btn-quiet py-2 text-[13px]" onClick={download}>
          Save to a file
        </button>
        <ImportButton />
      </div>
      <div className="label pt-2">Automatic backups</div>
      <Backups />
    </div>
  )
}

/** From the main menu, or after a defeat: every save on this device. */
export function LoadGame({ onClose, campaign }: { onClose: () => void; campaign?: string }) {
  return (
    <Modal title={campaign ? 'Go back to an earlier month' : 'Load game'} onClose={onClose}>
      <div className="space-y-2.5">
        <div className="label">{campaign ? 'This game' : 'Automatic backups'}</div>
        <Backups campaign={campaign} />
        <div className="label pt-2">Your saves</div>
        <Slots canSave={false} />
        <div className="grid">
          <ImportButton />
        </div>
      </div>
    </Modal>
  )
}

/** Another tab took over this game. Nothing here is saved until the player takes it back. */
export function DisplacedDialog() {
  const displaced = useGame((s) => s.displaced && !!s.game)
  const load = useGame((s) => s.loadGame)
  const quit = useGame((s) => s.quitToMenu)
  if (!displaced) return null
  return (
    <Modal
      title="This game is open in another tab"
      footer={
        <div className="flex justify-end gap-2">
          <button className="btn btn-quiet" onClick={quit}>
            Back to the menu
          </button>
          <button className="btn btn-primary" data-autofocus onClick={load}>
            Play here
          </button>
        </div>
      }
    >
      <p className="text-[15px] text-white/85">Two tabs would save over each other, so this one has stopped. Play here picks the game up from where the other tab last saved it.</p>
    </Modal>
  )
}
