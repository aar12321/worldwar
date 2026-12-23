import { useEffect, type ReactNode } from 'react'
import { gameAudio, type AudioPrefs } from '../audio/audio'
import { FX_SETTINGS, FX_SETTING_LABELS } from '../fx/quality'
import { useFxPrefs } from '../fx/settings'
import { useGame } from '../store'
import { KeysSheet } from './Help'
import { LevelPicker } from './kit'
import { SCALES, SCALE_LABELS } from './prefs'
import { settingDef, type SettingsTab } from './settingsDefs'

/** One setting: its name and what it does on the left (or above), its control under or beside it. Found by id when the jump window points at it. */
function SettingRow({ id, children, inline = false }: { id: string; children: ReactNode; inline?: boolean }) {
  const def = settingDef(id)
  const labelId = `set-${id}`
  return (
    <div data-setting={id} className={`setting-row ${inline ? 'inline' : ''}`}>
      <div className="min-w-0">
        <div id={labelId} className="text-[15px] font-medium">
          {def?.label ?? id}
        </div>
        {def && <p className="text-[13px] text-white/70 mt-0.5">{def.description}</p>}
      </div>
      <div className="setting-control">{children}</div>
    </div>
  )
}

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`switch ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}>
      <span className="switch-knob" />
      <span className="switch-text">{checked ? 'On' : 'Off'}</span>
    </button>
  )
}

function Volume({ label, value, onChange, disabled }: { label: string; value: number; onChange: (v: number) => void; disabled?: boolean }) {
  const pct = Math.round(value * 100)
  return (
    <div className="flex items-center gap-3">
      <input type="range" min={0} max={100} step={5} value={pct} disabled={disabled} aria-label={label} aria-valuetext={`${pct} percent`} className="flex-1 min-w-0" onChange={(e) => onChange(Number(e.target.value) / 100)} onPointerUp={() => gameAudio.play('order')} onKeyUp={() => gameAudio.play('order')} />
      <span className="w-11 text-right text-[13px] tabular-nums text-white/75">{pct}%</span>
    </div>
  )
}

/** The settings themselves, one tab at a time. The Settings desk shows them in a game and the main menu shows them in a window. */
export function SettingsRows({ tab, live }: { tab: SettingsTab; live: boolean }) {
  const settings = useGame((s) => s.settings)
  const ui = settings.ui
  const update = useGame((s) => s.updateSettings)
  const updatePrefs = useGame((s) => s.updatePrefs)
  const fxQuality = useFxPrefs((s) => s.quality)
  const autoTier = useFxPrefs((s) => s.autoTier)
  const fxFollow = useFxPrefs((s) => s.follow)
  const setFxQuality = useFxPrefs((s) => s.setQuality)
  const setFxFollow = useFxPrefs((s) => s.setFollow)
  const resetPrefs = useGame((s) => s.resetPrefs)
  const askConfirm = useGame((s) => s.askConfirm)
  const focus = useGame((s) => s.settingsFocus)
  // The jump window asked to show one setting: scroll to it, flash it once and put the keyboard on its control.
  useEffect(() => {
    if (!focus) return
    const row = document.querySelector<HTMLElement>(`[data-setting="${focus}"]`)
    if (row) {
      row.scrollIntoView({ block: 'center', behavior: 'auto' })
      row.classList.remove('flash')
      void row.offsetWidth
      row.classList.add('flash')
      row.querySelector<HTMLElement>('button, input, select')?.focus({ preventScroll: true })
    }
    useGame.setState({ settingsFocus: null })
  }, [focus, tab])
  const scaleIndex = Math.max(0, SCALES.indexOf(ui.scale))
  const audio = settings.audio
  const setAudio = (patch: Partial<AudioPrefs>) => update({ audio: { ...audio, ...patch } })
  return (
    <>
      {tab === 'look' && (
        <div className="space-y-1">
          <SettingRow id="scale">
            <LevelPicker label="Text and interface size" levels={SCALES.map((s) => SCALE_LABELS[s])} value={scaleIndex} onChange={(i) => updatePrefs({ scale: SCALES[i] })} />
          </SettingRow>
          <SettingRow id="contrast" inline>
            <Switch label="High contrast" checked={ui.contrast === 'high'} onChange={(v) => updatePrefs({ contrast: v ? 'high' : 'normal' })} />
          </SettingRow>
          <SettingRow id="palette" inline>
            <Switch label="Color-blind safe colors" checked={ui.palette === 'colorblind'} onChange={(v) => updatePrefs({ palette: v ? 'colorblind' : 'standard' })} />
          </SettingRow>
          <SettingRow id="density">
            <LevelPicker label="Spacing" levels={['Comfortable', 'Compact']} value={ui.density === 'compact' ? 1 : 0} onChange={(i) => updatePrefs({ density: i === 1 ? 'compact' : 'comfortable' })} />
          </SettingRow>
          <SettingRow id="motion">
            <LevelPicker label="Motion" levels={['Follow the system', 'Reduce', 'Full']} value={['system', 'reduce', 'full'].indexOf(ui.motion)} onChange={(i) => updatePrefs({ motion: (['system', 'reduce', 'full'] as const)[i] })} />
          </SettingRow>
          <SettingRow id="fxQuality">
            <LevelPicker label="Effects quality" levels={FX_SETTINGS.map((q) => FX_SETTING_LABELS[q])} value={FX_SETTINGS.indexOf(fxQuality)} onChange={(i) => setFxQuality(FX_SETTINGS[i])} />
            {fxQuality === 'auto' && <p className="text-[12px] text-white/60 mt-1">Right now: {FX_SETTING_LABELS[autoTier]}</p>}
          </SettingRow>
          <SettingRow id="fxFollow" inline>
            <Switch label="Follow the action" checked={fxFollow} onChange={setFxFollow} />
          </SettingRow>
          <SettingRow id="widths" inline>
            <button className="btn" disabled={Object.keys(ui.panelWidths).length === 0} onClick={() => updatePrefs({ panelWidths: {} })}>
              Reset widths
            </button>
          </SettingRow>
          <SettingRow id="pins" inline>
            <span className="flex flex-wrap gap-2">
              <button className="btn" disabled={ui.pinned.length === 0} onClick={() => updatePrefs({ pinned: [] })}>
                Clear pins ({ui.pinned.length})
              </button>
              <button className="btn" disabled={ui.recents.length === 0} onClick={() => updatePrefs({ recents: [] })}>
                Clear recents ({ui.recents.length})
              </button>
            </span>
          </SettingRow>
          <SettingRow id="reset" inline>
            <button className="btn btn-red" onClick={() => askConfirm({ title: 'Reset look and feel?', text: 'Text size, contrast, colors, spacing and motion go back to the defaults. Your pins, saved games and game settings stay as they are.', label: 'Reset', danger: true, run: resetPrefs })}>
              Reset to defaults
            </button>
          </SettingRow>
        </div>
      )}
      {tab === 'play' && (
        <div className="space-y-1">
          {live && (
            <>
              <SettingRow id="pauseOnBattles" inline>
                <Switch label="Pause for my battles" checked={settings.pauseOnBattles} onChange={(v) => update({ pauseOnBattles: v })} />
              </SettingRow>
              <SettingRow id="liveReport">
                <select className="field px-3 py-2 w-full" aria-label="When a month ends" value={settings.liveReport} onChange={(e) => update({ liveReport: e.target.value as 'note' | 'pause' })}>
                  <option value="note">Show a short note</option>
                  <option value="pause">Pause for the report</option>
                </select>
              </SettingRow>
            </>
          )}
          <SettingRow id="battleScenes">
            <select className="field px-3 py-2 w-full" aria-label="Battle windows" value={settings.battleScenes} onChange={(e) => update({ battleScenes: e.target.value as 'all' | 'mine' | 'off' })}>
              <option value="all">Every battle I am in</option>
              <option value="mine">Only my attacks</option>
              <option value="off">Off</option>
            </select>
          </SettingRow>
          <SettingRow id="fxSpeed">
            <LevelPicker label="Battle speed" levels={['1×', '2×']} value={settings.fxSpeed === 2 ? 1 : 0} onChange={(i) => update({ fxSpeed: i === 1 ? 2 : 1 })} />
          </SettingRow>
          {!live && (
            <SettingRow id="monthlyReport" inline>
              <Switch label="Monthly report after each turn" checked={settings.monthlyReport} onChange={(v) => update({ monthlyReport: v })} />
            </SettingRow>
          )}
          <SettingRow id="showGuide" inline>
            <Switch label="First-steps checklist in the Briefing" checked={settings.showGuide} onChange={(v) => update({ showGuide: v })} />
          </SettingRow>
        </div>
      )}
      {tab === 'keys' && (
        <div data-setting="shortcuts">
          <KeysSheet live={live} />
        </div>
      )}
      {tab === 'sound' && (
        <div className="space-y-1">
          <SettingRow id="mute" inline>
            <Switch label="Sound" checked={!audio.muted} onChange={(v) => setAudio({ muted: !v })} />
          </SettingRow>
          <SettingRow id="volume">
            <Volume label="Volume" value={audio.master} disabled={audio.muted} onChange={(master) => setAudio({ master })} />
          </SettingRow>
          <SettingRow id="music">
            <Volume label="Music" value={audio.music} disabled={audio.muted} onChange={(music) => setAudio({ music })} />
          </SettingRow>
          <SettingRow id="effects">
            <Volume label="Effects" value={audio.effects} disabled={audio.muted} onChange={(effects) => setAudio({ effects })} />
          </SettingRow>
        </div>
      )}
    </>
  )
}
