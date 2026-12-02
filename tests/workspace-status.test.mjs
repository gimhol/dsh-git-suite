import assert from 'node:assert/strict'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'

const dist = pathToFileURL(join(process.cwd(), 'dist')).href + '/'
const { parseWorkspaceStatus } = await import(`${dist}parsers.js`)

/** Join records the way `git status --porcelain=v2 -z` does: one trailing NUL each. */
function porcelainV2(records) {
  return records.map(record => `${record}\0`).join('')
}

test('keeps spaces in every kind of porcelain v2 path', () => {
  const output = porcelainV2([
    '# branch.head main',
    // Ordinary change: 8 fixed fields, then the path.
    '1 .M N... 100644 100644 100644 aaaaaaa bbbbbbb keep.txt',
    '1 A. N... 000000 100644 100644 0000000 ccccccc new file.txt',
    // Rename: 9 fixed fields, then the new path; the old path is the next NUL field.
    '2 RM N... 100644 100644 100644 ddddddd eeeeeee R100 kept file.txt',
    'keep.txt',
    // Unmerged: 10 fixed fields, then the path.
    'u UU N... 100644 100644 100644 100644 fffffff ggggggg hhhhhhh conflict file.txt',
    // Untracked.
    '? untracked file.txt',
  ])

  const { entries } = parseWorkspaceStatus(output)
  assert.deepEqual(
    entries.map(entry => [entry.path, entry.origPath, entry.index, entry.worktree]),
    [
      ['keep.txt', null, '.', 'M'],
      ['new file.txt', null, 'A', '.'],
      ['kept file.txt', 'keep.txt', 'R', 'M'],
      ['conflict file.txt', null, 'U', 'U'],
      ['untracked file.txt', null, '?', '?'],
    ],
  )
})

test('keeps leading and repeated spaces inside a path', () => {
  const output = porcelainV2([
    '1 .M N... 100644 100644 100644 aaaaaaa bbbbbbb  leading space.txt',
    '1 .M N... 100644 100644 100644 ccccccc ddddddd two  spaces.txt',
  ])

  const { entries } = parseWorkspaceStatus(output)
  assert.deepEqual(entries.map(entry => entry.path), [' leading space.txt', 'two  spaces.txt'])
})

test('reads branch metadata beside space-containing paths', () => {
  const output = porcelainV2([
    '# branch.oid abcdef0123456789',
    '# branch.head main',
    '# branch.upstream origin/main',
    '# branch.ab +2 -1',
    '1 M. N... 100644 100644 100644 aaaaaaa bbbbbbb staged file.txt',
  ])

  const parsed = parseWorkspaceStatus(output)
  assert.equal(parsed.branch, 'main')
  assert.equal(parsed.upstream, 'origin/main')
  assert.equal(parsed.ahead, 2)
  assert.equal(parsed.behind, 1)
  assert.equal(parsed.entries.length, 1)
  assert.equal(parsed.entries[0].path, 'staged file.txt')
})
