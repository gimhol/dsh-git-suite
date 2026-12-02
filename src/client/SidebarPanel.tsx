import type * as React from 'react'
import { GitLogPanel } from './GitLogPanel.js'
import { h, useLayoutEffect, useRef, useState } from './runtime.js'
import type { Translate } from './types.js'
import { cls } from './styles.js'

/**
 * Below this rendered width the right panel keeps the sidebar's single-column
 * layout. It matches the stylesheet's `max-width: 900px` breakpoint, but is
 * measured from the tab itself: DSH's right panel can be dragged wide or shown
 * fullscreen, and then the panel should lay out like the standalone page.
 */
const NARROW_WIDTH = 900

/**
 * The right-sidebar tab body. It renders the same panel as the main area and
 * follows its own width instead of always using the narrow layout: a docked
 * column keeps the single-column body, while a wide (dragged or fullscreen) tab
 * gets the same tree, side-by-side commit page, and splitters as the main panel.
 * The slot is Session-scoped, so the panel opens on the repository of the
 * working directory the current Session belongs to.
 */
export function SidebarGitLogPanel({ t, sessionId }: { t: Translate; sessionId?: string }): React.ReactElement {
  const hostRef = useRef<HTMLDivElement | null>(null)
  // Start narrow: a docked right panel is the common case, and the layout effect
  // below has the real width before the browser paints.
  const [narrow, setNarrow] = useState(true)

  useLayoutEffect(() => {
    const element = hostRef.current
    if (element === null) return undefined
    const apply = (width: number): void => {
      // An unmeasured (0) element keeps the narrow default rather than expanding.
      setNarrow(width <= 0 || width <= NARROW_WIDTH)
    }
    apply(element.getBoundingClientRect().width)
    if (typeof ResizeObserver !== 'function') {
      const onResize = (): void => apply(element.getBoundingClientRect().width)
      window.addEventListener('resize', onResize)
      return () => window.removeEventListener('resize', onResize)
    }
    const observer = new ResizeObserver(entries => {
      const entry = entries[0]
      apply(entry?.contentRect.width ?? element.getBoundingClientRect().width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={hostRef} className={cls('dsh-gitlog-sidebar', narrow ? 'is-narrow' : '')}>
      <GitLogPanel t={t} compact={narrow} sessionId={sessionId} />
    </div>
  )
}
