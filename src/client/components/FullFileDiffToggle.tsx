import type * as React from 'react'
import { h } from '../runtime.js'
import type { FullFileDiff } from '../lib/use-full-file-diff.js'
import type { Translate } from '../types.js'
import { WholeFileIcon } from './GitLogIcon.js'
import { Spinner } from './States.js'
import { tooltipProps } from './Tooltip.js'
import { cls } from '../styles.js'

/** Icon button that switches one diff between its hunks and the whole file. */
export function FullFileDiffToggle({ full, t }: { full: FullFileDiff; t: Translate }): React.ReactElement {
  const label = full.active ? t('diffFullFileHide') : t('diffFullFileShow')
  return (
    <button
      type="button"
      className={cls(`dsh-gitlog-diff-mode${full.active ? ' is-active' : ''}`)}
      aria-label={label}
      aria-pressed={full.active}
      disabled={full.loading}
      {...tooltipProps(label)}
      onClick={full.toggle}
    >
      {full.loading ? <Spinner size={14} active /> : <WholeFileIcon />}
    </button>
  )
}
