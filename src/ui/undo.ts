import type { Order } from '../engine/types'
import { useGame } from '../store'

function cancel(order: Order) {
  // Found again by itself, not by its old place in the line: an earlier one may have been cancelled since.
  const at = useGame.getState().orders.indexOf(order)
  if (at >= 0) useGame.getState().removeOrder(at)
}

/** Runs something that issues orders, then offers Undo (done at once) or Cancel (queued for the month end) in a toast. */
export function runWithUndo(what: string, fn: () => void): void {
  const before = useGame.getState()
  const undos = before.undoStack.length
  const queued = before.orders.length
  fn()
  const st = useGame.getState()
  if (st.undoStack.length > undos) {
    const step = st.undoStack.at(-1)
    // The message can outlive the step: something newer may be on top by the time it is pressed, and that is not what it offers to undo.
    const run = () => (useGame.getState().undoStack.at(-1) === step ? useGame.getState().undo() : useGame.getState().toast('Something newer comes first. Undo that one from the tray, or with Ctrl+Z.', 'info'))
    st.toast(`Done: ${what}`, 'success', 6000, { label: 'Undo', run })
  }
  else if (st.orders.length > queued) {
    const order = st.orders.at(-1)!
    st.toast(`Queued: ${what}`, 'info', 6000, { label: 'Cancel', run: () => cancel(order) })
  }
}
