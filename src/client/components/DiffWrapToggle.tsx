import type * as React from 'react'
import { h } from '../runtime.js'
import type { Translate } from '../types.js'
import { WrapIcon } from './GitLogIcon.js'
import { tooltipProps } from './Tooltip.js'
import { cls } from '../styles.js'

/** Icon button that switches long diff lines between wrapping and side-scrolling. */
export function DiffWrapToggle({ wrap, onToggle, t }: {
  wrap: boolean
  onToggle(): void
  t: Translate
}): React.ReactElement {
  const label = wrap ? t('diffWrapDisable') : t('diffWrapEnable')
  return (
    <button
      type="button"
      className={cls(`dsh-gitlog-diff-mode${wrap ? ' is-active' : ''}`)}
      aria-label={label}
      aria-pressed={wrap}
      {...tooltipProps(label)}
      onClick={onToggle}
    >
      <WrapIcon />
    </button>
  )
}
