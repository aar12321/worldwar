/**
 * One campaign, one tab. The autosave is shared by every tab of the site, so two tabs playing would write over each other. The tab that
 * opened a game last owns the save; an older one is told, stops its clock and writes nothing more until the player picks it again.
 */
const OWNER_KEY = 'worlds-of-others-owner'

export interface TabGuard {
  /** This tab is now the one playing. */
  claim(): void
  /** Whether another tab has taken the save since this one claimed it. */
  displaced(): boolean
}

export function createTabGuard(id: string, storage: () => Storage | null, target: Pick<Window, 'addEventListener'> | null, onDisplaced: () => void, onSavesChanged: () => void): TabGuard {
  let owns = false
  let lost = false
  target?.addEventListener('storage', (e: StorageEvent) => {
    if (e.key === OWNER_KEY && owns && e.newValue !== null && e.newValue !== id) {
      owns = false
      lost = true
      onDisplaced()
    } else if (e.key !== OWNER_KEY) onSavesChanged()
  })
  return {
    claim() {
      owns = true
      lost = false
      try {
        storage()?.setItem(OWNER_KEY, id)
      } catch {
        /* without storage nothing is shared, so there is nothing to guard */
      }
    },
    displaced: () => lost,
  }
}
