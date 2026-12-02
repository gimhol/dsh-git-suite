/**
 * Geometry for dragging a dialog frame by its edges and corners.
 *
 * A resize drag pins the frame to a fixed box, so the rule is simply: the edges
 * the pointer does not touch stay where they are, and the ones it does move by
 * the pointer delta. Sizes are clamped to the smallest usable frame and to the
 * room left in the viewport, so a frame can never be dragged off screen.
 */

/** Which edges follow the pointer: `n`/`s` move vertically, `e`/`w` horizontally. */
export type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'

/** A frame box in viewport coordinates. */
export interface FrameRect {
  left: number
  top: number
  width: number
  height: number
}

/** Limits a resize keeps: the smallest frame, and the room kept around it. */
export interface ResizeLimits {
  /** Smallest frame width. */
  minWidth: number
  /** Smallest frame height. */
  minHeight: number
  /** Free space kept between the frame and the viewport edges. */
  margin: number
  /** Closest a moving edge may come to a viewport edge. */
  edge: number
}

/**
 * Clamp a position or size. A frame can be wider than the room left on screen,
 * which puts `max` below `min`; the minimum wins there instead of inverting the
 * range and snapping the frame to a negative size.
 * @param value - proposed number.
 * @param min - smallest allowed value.
 * @param max - largest allowed value.
 * @returns the clamped value.
 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(max, min))
}

/**
 * Apply one pointer delta to a frame box.
 * @param start - the box when the drag began.
 * @param dir - the edge or corner the pointer moves.
 * @param dx - horizontal pointer delta since the drag began.
 * @param dy - vertical pointer delta since the drag began.
 * @param viewport - current viewport size.
 * @param limits - minimum frame size and the clearances to keep.
 * @returns the resized box, clamped to the viewport.
 */
export function resizeFrame(
  start: FrameRect,
  dir: ResizeDirection,
  dx: number,
  dy: number,
  viewport: { width: number; height: number },
  limits: ResizeLimits,
): FrameRect {
  let { left, top, width, height } = start
  if (dir.includes('e')) {
    width = clamp(start.width + dx, limits.minWidth, viewport.width - start.left - limits.margin)
  } else if (dir.includes('w')) {
    // The right edge stays put, so the width follows from the new left edge.
    const right = start.left + start.width
    left = clamp(start.left + dx, limits.edge, right - limits.minWidth)
    width = right - left
  }
  if (dir.includes('s')) {
    height = clamp(start.height + dy, limits.minHeight, viewport.height - start.top - limits.margin)
  } else if (dir.includes('n')) {
    // The bottom edge stays put, so the height follows from the new top edge.
    const bottom = start.top + start.height
    top = clamp(start.top + dy, limits.edge, bottom - limits.minHeight)
    height = bottom - top
  }
  return { left, top, width, height }
}
