import { useState } from 'react'
import { Modal } from './Modal'
import { SettingsRows } from './SettingsRows'
import { SETTINGS_TABS, type SettingsTab } from './settingsDefs'

/** The same settings as in a game, before one is started. Saves have their own window on the menu. */
export function MenuSettings({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<SettingsTab>('look')
  return (
    <Modal title="Settings" onClose={onClose}>
      <div className="segmented mb-4" role="tablist" aria-label="Settings">
        {SETTINGS_TABS.filter(([id]) => id !== 'saves').map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <SettingsRows tab={tab} live={false} />
    </Modal>
  )
}
