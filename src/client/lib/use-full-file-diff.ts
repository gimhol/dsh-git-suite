import { useEffect, useRef, useState } from '../runtime.js'
import { isAbortError, toApiError } from './api.js'

/** The whole-file version of one diff, as the host returns it. */
export interface FullFilePatch {
  patch: string
  truncated: boolean
}

/** One diff's whole-file view: whether it is on, what was loaded, and the toggle. */
export interface FullFileDiff {
  /** The view should render `patch` instead of the caller's hunk-only patch. */
  active: boolean
  loading: boolean
  error: string | null
  /** Loaded whole-file patch; null until the first response arrives. */
  patch: string | null
  /** The host capped the whole-file patch. */
  truncated: boolean
  toggle(): void
}

interface FullFileState {
  /** Diff identity the cached patch belongs to. */
  key: unknown
  active: boolean
  loading: boolean
  error: string | null
  patch: string | null
  truncated: boolean
}

/**
 * Load the same change with every unchanged line as context.
 *
 * Diffs normally carry three context lines, so the whole file has to be
 * requested separately. `key` identifies one diff (for example the patch string
 * or the loaded diff object); when it changes the cached patch is dropped and
 * reloaded, while the on/off choice is kept so switching files stays in the
 * whole-file view.
 */
export function useFullFileDiff(
  key: unknown,
  load: ((signal: AbortSignal) => Promise<FullFilePatch>) | null,
): FullFileDiff {
  const [state, setState] = useState<FullFileState>(() => ({
    key,
    active: false,
    loading: false,
    error: null,
    patch: null,
    truncated: false,
  }))

  // A different diff: drop the previous file's patch before it is rendered.
  if (state.key !== key) {
    setState({
      key,
      active: state.active,
      loading: false,
      error: null,
      patch: null,
      truncated: false,
    })
  }

  // Callers build their loader inline; the latest closure is always the one to run.
  const loader = useRef(load)
  loader.current = load
  const { active, patch, key: stateKey } = state

  useEffect(() => {
    if (!active || patch !== null) return undefined
    const request = loader.current
    if (request === null) return undefined
    const controller = new AbortController()
    setState(current => (current.key === stateKey ? { ...current, loading: true, error: null } : current))
    request(controller.signal)
      .then(payload => {
        if (controller.signal.aborted) return
        setState(current => (current.key === stateKey
          ? { ...current, loading: false, patch: payload.patch, truncated: payload.truncated }
          : current))
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return
        setState(current => (current.key === stateKey
          ? { ...current, loading: false, error: toApiError(error).message }
          : current))
      })
    return () => controller.abort()
  }, [active, patch, stateKey])

  return {
    active: state.active,
    loading: state.loading,
    error: state.error,
    patch: state.patch,
    truncated: state.truncated,
    toggle(): void {
      setState(current => ({ ...current, active: !current.active, error: null }))
    },
  }
}
