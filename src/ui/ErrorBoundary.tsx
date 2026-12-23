import { Component, type ErrorInfo, type ReactNode } from 'react'
import { SAVE_KEYS } from '../store'

interface State {
  failed: boolean
  note?: string
}

/** Keeps a render error from leaving a black screen, and never costs the player their save. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Worlds of Others crashed', error, info.componentStack)
  }

  /** The save exactly as it is stored, so a game that keeps crashing is never lost and can be sent in with a report. */
  private keepCopy = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEYS[0])
      if (!raw) return this.setState({ note: 'There is no saved game on this device.' })
      const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url
      a.download = 'worlds-of-others-save.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      this.setState({ note: 'Saved to your downloads. Load game on the main menu can open it.' })
    } catch {
      this.setState({ note: 'This browser would not let the game read its save.' })
    }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black px-6 text-center">
        <h1 className="text-[28px] font-semibold tracking-tight">Something went wrong</h1>
        <p className="max-w-md text-[15px] text-white/65">The game hit an error. Your game is saved. Reload to get back to the main menu, then press Continue. If it stops again at the same point, press Load game there and pick an earlier month.</p>
        <div className="flex gap-3">
          <button className="btn btn-primary px-5 py-2.5" onClick={() => window.location.reload()} autoFocus>
            Reload
          </button>
          <button className="btn px-5 py-2.5" onClick={this.keepCopy}>
            Save a copy to a file
          </button>
        </div>
        {this.state.note && <p className="text-[14px] text-white/75" role="status">{this.state.note}</p>}
      </div>
    )
  }
}
