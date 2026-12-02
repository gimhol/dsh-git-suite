/**
 * The patch in its own modal: same DiffView, a much larger frame, and its own
 * unified/split toggle so the inline pane keeps its layout.
 */
import type * as React from 'react'
import { h } from '../runtime.js'
import type { FullFileDiff } from '../lib/use-full-file-diff.js'
import type { Translate } from '../types.js'
import type { DiffMode } from './DiffView.js'
import { DiffView } from './DiffView.js'
import { DialogShell } from './DialogShell.js'
import { DiffWrapToggle } from './DiffWrapToggle.js'
import { FullFileDiffToggle } from './FullFileDiffToggle.js'
import { SplitDiffIcon, UnifiedDiffIcon } from './GitLogIcon.js'
import { tooltipProps } from './Tooltip.js'
import { cls } from '../styles.js'

export interface DiffDialogProps {
  /** Path shown as the dialog title; the patch belongs to this file. */
  path: string
  patch: string
  t: Translate
  mode: DiffMode
  /** Wrap long lines in the dialog's diff. */
  wrap: boolean
  /** Whole-file toggle state from the pane the dialog was opened from. */
  full?: FullFileDiff
  onToggleMode(): void
  onToggleWrap(): void
  onClose(): void
}

/** Read-only diff rendered in a large modal window. */
export function DiffDialog({
  path,
  patch,
  t,
  mode,
  wrap,
  full,
  onToggleMode,
  onToggleWrap,
  onClose,
}: DiffDialogProps): React.ReactElement {
  const modeLabel = mode === 'split' ? t('diffUnified') : t('diffSplit')
  return (
    <DialogShell
      title={path}
      t={t}
      resizable
      draggable
      frameClassName={cls('dsh-gitlog-diff-dialog')}
      onClose={onClose}
    >
      <div className={cls('dsh-gitlog-diff-dialog-toolbar')}>
        <span className={cls('dsh-gitlog-diff-actions')}>
          {full === undefined ? null : <FullFileDiffToggle full={full} t={t} />}
          <DiffWrapToggle wrap={wrap} onToggle={onToggleWrap} t={t} />
          <button
            type="button"
            className={cls('dsh-gitlog-diff-mode')}
            aria-label={modeLabel}
            {...tooltipProps(modeLabel)}
            onClick={onToggleMode}
          >
            {mode === 'split' ? <UnifiedDiffIcon /> : <SplitDiffIcon />}
          </button>
        </span>
      </div>
      {full !== undefined && full.active && full.error !== null
        ? <p className={cls('dsh-gitlog-note')} role="alert">{full.error}</p>
        : null}
      <div className={cls('dsh-gitlog-diff-dialog-body')}>
        <DiffView patch={patch} t={t} path={path} mode={mode} wrap={wrap} empty={t('fileNoPatch')} />
      </div>
      {full !== undefined && full.active && full.patch !== null && full.truncated
        ? <p className={cls('dsh-gitlog-note')}>{t('patchTruncated')}</p>
        : null}
    </DialogShell>
  )
}
