/**
 * Shared diff sizing rules. A normal diff carries three context lines; a
 * whole-file diff asks Git for more context than any real file has, so every
 * unchanged line between two changes (and around them) is printed too.
 */

/** Context lines a normal diff asks Git for. */
export const DEFAULT_DIFF_CONTEXT = 3

/** Context large enough that Git prints the whole file around every change. */
export const FULL_DIFF_CONTEXT = 1_000_000

/** Character cap for an ordinary patch response. */
export const MAX_PATCH_CHARS = 400_000

/** Character cap for a whole-file patch, which is expected to be much larger. */
export const MAX_FULL_PATCH_CHARS = 2_000_000

/** `--unified=N`: three context lines, or enough to show the whole file. */
export function unifiedOption(full: boolean): string {
  return `--unified=${full ? FULL_DIFF_CONTEXT : DEFAULT_DIFF_CONTEXT}`
}

/**
 * Cap a patch at a character budget without cutting through a line, so the last
 * row the viewer renders still parses as a diff line.
 */
export function truncatePatch(patch: string, limit: number): { patch: string; truncated: boolean } {
  if (patch.length <= limit) return { patch, truncated: false }
  const cut = patch.lastIndexOf('\n', limit)
  return { patch: patch.slice(0, cut > 0 ? cut : limit), truncated: true }
}
