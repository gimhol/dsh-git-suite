import type * as React from 'react'
import { h, useEffect, useRef, useState } from '../runtime.js'
import type { ResizeDirection } from '../lib/dialog-resize.js'
import { resizeFrame } from '../lib/dialog-resize.js'
import type { Translate } from '../types.js'
import { cls } from '../styles.js'

export interface DialogShellProps {
  title: string
  t: Translate
  /** Wider frame for dialogs that list branches or long URLs. */
  wide?: boolean
  /** Extra class on the frame, e.g. a larger diff dialog. */
  frameClassName?: string
  /** Let the user drag any edge or corner to resize the frame. */
  resizable?: boolean
  /** Let the user move the frame by dragging its header. */
  draggable?: boolean
  /**
   * Wrap the content in the shared padded block. A dialog that manages its own
   * padding (for example a two-column layout) passes `false` and pads itself.
   */
  padded?: boolean
  onClose(): void
  children: React.ReactNode
}

/** Smallest frame the resize grips allow. */
const MIN_WIDTH = 380
const MIN_HEIGHT = 260
/** Keeps the frame clear of the viewport edges while resizing or moving. */
const VIEWPORT_MARGIN = 24
/** The half margin a dragged frame may approach before it is clamped. */
const DRAG_EDGE = VIEWPORT_MARGIN / 2
/** Limits every resize drag shares with the frame mover. */
const RESIZE_LIMITS = {
  minWidth: MIN_WIDTH,
  minHeight: MIN_HEIGHT,
  margin: VIEWPORT_MARGIN,
  edge: DRAG_EDGE,
}

/** A frame the user has moved or resized; sizes stay undefined until resized. */
interface FrameBox {
  left: number
  top: number
  width?: number
  height?: number
}

/** One grip: the direction it resizes from, and its accessible name. */
interface ResizeGrip {
  dir: ResizeDirection
  label: Parameters<Translate>[0]
}

/**
 * Edges first, then corners, so a corner wins where the two hit areas overlap.
 * The frame can grow or shrink from every side, not just its bottom-right.
 */
const RESIZE_GRIPS: ReadonlyArray<ResizeGrip> = [
  { dir: 'n', label: 'resizeNorth' },
  { dir: 's', label: 'resizeSouth' },
  { dir: 'w', label: 'resizeWest' },
  { dir: 'e', label: 'resizeEast' },
  { dir: 'nw', label: 'resizeNorthWest' },
  { dir: 'ne', label: 'resizeNorthEast' },
  { dir: 'sw', label: 'resizeSouthWest' },
  { dir: 'se', label: 'resizeSouthEast' },
]

/** Shared modal frame used by the repository and commit-action dialogs. */
export function DialogShell({
  title,
  t,
  wide = false,
  frameClassName,
  resizable = false,
  draggable = false,
  padded = true,
  onClose,
  children,
}: DialogShellProps): React.ReactElement {
  // A click only dismisses the modal when the press started on the backdrop
  // itself; selecting text inside and releasing outside must not close it.
  const pressedBackdrop = useRef(false)
  const frameRef = useRef<HTMLDivElement | null>(null)
  /** User-chosen frame box; null keeps the CSS default (centered, auto-sized). */
  const [box, setBox] = useState<FrameBox | null>(null)
  const sized = box !== null && box.width !== undefined && box.height !== undefined

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // Drag one edge or corner: the opposite edges stay put while the pointer
  // moves this one, clamped to the viewport and to the minimum frame. The frame
  // is pinned to its current box first, so a centered dialog does not drift
  // sideways while only one edge follows the pointer.
  const startResize = (event: React.PointerEvent<HTMLDivElement>, dir: ResizeDirection): void => {
    if (event.button !== 0) return
    const frame = frameRef.current
    if (frame === null) return
    event.preventDefault()
    const rect = frame.getBoundingClientRect()
    const origin = { x: event.clientX, y: event.clientY }
    const start = { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
    // Pin the frame to the box it has now, then let the helper move one edge.
    setBox(start)
    const grip = event.currentTarget
    grip.setPointerCapture(event.pointerId)
    const move = (moveEvent: PointerEvent): void => {
      const viewport = { width: window.innerWidth, height: window.innerHeight }
      setBox(resizeFrame(start, dir, moveEvent.clientX - origin.x, moveEvent.clientY - origin.y, viewport, RESIZE_LIMITS))
    }
    const end = (): void => {
      grip.removeEventListener('pointermove', move)
      grip.removeEventListener('pointerup', end)
      grip.removeEventListener('pointercancel', end)
    }
    grip.addEventListener('pointermove', move)
    grip.addEventListener('pointerup', end)
    grip.addEventListener('pointercancel', end)
  }

  // Drag the header to move the frame; buttons inside it keep their own press.
  const startDrag = (event: React.PointerEvent<HTMLDivElement>): void => {
    if (!draggable) return
    const frame = frameRef.current
    if (frame === null) return
    if ((event.target as HTMLElement).closest('button, a, input, textarea, select') !== null) return
    event.preventDefault()
    const rect = frame.getBoundingClientRect()
    const origin = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top }
    const header = event.currentTarget
    header.setPointerCapture(event.pointerId)
    const move = (moveEvent: PointerEvent): void => {
      const left = Math.min(
        Math.max(DRAG_EDGE, origin.left + (moveEvent.clientX - origin.x)),
        Math.max(DRAG_EDGE, window.innerWidth - rect.width - DRAG_EDGE),
      )
      const top = Math.min(
        Math.max(DRAG_EDGE, origin.top + (moveEvent.clientY - origin.y)),
        Math.max(DRAG_EDGE, window.innerHeight - rect.height - DRAG_EDGE),
      )
      setBox(current => ({ ...current, left, top }))
    }
    const end = (): void => {
      header.removeEventListener('pointermove', move)
      header.removeEventListener('pointerup', end)
      header.removeEventListener('pointercancel', end)
    }
    header.addEventListener('pointermove', move)
    header.addEventListener('pointerup', end)
    header.addEventListener('pointercancel', end)
  }

  return (
    <div
      className={cls('dsh-gitlog-modal-backdrop')}
      onMouseDown={event => {
        pressedBackdrop.current = event.target === event.currentTarget
      }}
      onClick={event => {
        const dismiss = pressedBackdrop.current && event.target === event.currentTarget
        pressedBackdrop.current = false
        if (dismiss) onClose()
      }}
    >
      <div
        ref={frameRef}
        className={cls(`dsh-gitlog-modal dsh-gitlog-repo-dialog${wide ? ' dsh-gitlog-dialog-wide' : ''}${frameClassName === undefined ? '' : ` ${frameClassName}`}${sized ? ' is-sized' : ''}`)}
        style={box === null
          ? undefined
          : {
              position: 'fixed',
              left: `${box.left}px`,
              top: `${box.top}px`,
              margin: 0,
              ...(box.width === undefined || box.height === undefined
                ? {}
                : { width: `${box.width}px`, height: `${box.height}px` }),
            }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div
          className={cls(`dsh-gitlog-modal-head${draggable ? ' is-draggable' : ''}`)}
          onPointerDown={startDrag}
        >
          <h2>{title}</h2>
          <button
            type="button"
            className={cls('dsh-gitlog-modal-close')}
            onClick={onClose}
            aria-label={t('close')}
          >
            ×
          </button>
        </div>
        <div className={cls('dsh-gitlog-modal-body')}>
          {padded ? <div className={cls('dsh-gitlog-modal-content')}>{children}</div> : children}
        </div>
        {resizable
          ? RESIZE_GRIPS.map(grip => (
              <div
                key={grip.dir}
                className={cls(`dsh-gitlog-dialog-resize is-${grip.dir}`)}
                role="separator"
                aria-label={t(grip.label)}
                onPointerDown={event => startResize(event, grip.dir)}
              />
            ))
          : null}
      </div>
    </div>
  )
}
