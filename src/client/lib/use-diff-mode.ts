import { useState } from '../runtime.js'
import { readUiState, writeUiState } from './ui-state.js'
import type { DiffMode } from '../components/DiffView.js'

/** Diff layout and line-wrapping preferences, shared by every diff view. */
export interface DiffViewPrefs {
  mode: DiffMode
  /** Long lines wrap instead of scrolling sideways. */
  wrap: boolean
  toggle(): void
  toggleWrap(): void
}

export function useDiffMode(): DiffViewPrefs {
  const [mode, setMode] = useState<DiffMode>(() => readUiState().diffMode ?? 'unified')
  const [wrap, setWrap] = useState(() => readUiState().diffWrap ?? false)
  return {
    mode,
    wrap,
    toggle(): void {
      setMode(current => {
        const next: DiffMode = current === 'unified' ? 'split' : 'unified'
        writeUiState({ diffMode: next })
        return next
      })
    },
    toggleWrap(): void {
      setWrap(current => {
        const next = !current
        writeUiState({ diffWrap: next })
        return next
      })
    },
  }
}
