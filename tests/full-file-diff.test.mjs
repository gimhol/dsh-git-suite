import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'

const dist = pathToFileURL(join(process.cwd(), 'dist')).href + '/'
const { readWorkspaceDiff } = await import(`${dist}routes/workspace-diff.js`)
const { readFileCommitDiff } = await import(`${dist}routes/file-history.js`)
const { createWorkspaceActionHandler } = await import(`${dist}workspace-action.js`)

function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' })
}

function init(root) {
  git(root, ['init', '-q', '-b', 'main'])
  git(root, ['config', 'user.email', 'test@example.com'])
  git(root, ['config', 'user.name', 'Test'])
}

/** One reader call against a repository without going through the web server. */
function context(root) {
  return {
    workspaces: () => [],
    defaultPath: () => root,
    sessionDirectory: () => null,
  }
}

function diffUrl(params) {
  const url = new URL('http://dsh.local/')
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  return url
}

/** POST one workspace action through the real handler. */
async function post(handler, body) {
  const server = http.createServer((req, res) => { void handler(req, res) })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}`, {
      method: 'POST',
      headers: { 'x-dsh-git-suite': '1', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    return { status: response.status, payload: await response.json() }
  } finally {
    server.closeAllConnections()
    server.close()
  }
}

const lines = (count, change) => Array.from({ length: count }, (_, index) => {
  const number = index + 1
  return change !== undefined && number === change.at ? `line ${number} changed` : `line ${number}`
}).join('\n') + '\n'

test('context=full keeps every unchanged line of a working-tree diff', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-full-diff-'))
  try {
    init(root)
    writeFileSync(join(root, 'notes.txt'), lines(30))
    git(root, ['add', '.'])
    git(root, ['commit', '-qm', 'init'])
    writeFileSync(join(root, 'notes.txt'), lines(30, { at: 15 }))

    const hunkOnly = await readWorkspaceDiff(context(root), diffUrl({
      mode: 'workspace-diff',
      file: 'notes.txt',
      scope: 'unstaged',
    }), AbortSignal.timeout(5000))
    assert.ok(hunkOnly.diff.patch.includes('-line 15'), 'the changed line is in the normal diff')
    assert.ok(!/^ line 1$/m.test(hunkOnly.diff.patch), 'a far-away context line is not')
    assert.ok(!/^ line 30$/m.test(hunkOnly.diff.patch), 'the file tail is not context either')

    const full = await readWorkspaceDiff(context(root), diffUrl({
      mode: 'workspace-diff',
      file: 'notes.txt',
      scope: 'unstaged',
      context: 'full',
    }), AbortSignal.timeout(5000))
    assert.equal(full.diff.patch.match(/^@@ /gm)?.length, 1, 'the whole file is one hunk')
    assert.ok(/^ line 1$/m.test(full.diff.patch))
    assert.ok(/^ line 30$/m.test(full.diff.patch))
    assert.ok(full.diff.patch.includes('-line 15'))
    assert.ok(full.diff.patch.includes('+line 15 changed'))
    assert.equal(full.diff.truncated, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('a whole-file commit diff keeps a rename when both names are passed', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-full-rename-'))
  try {
    init(root)
    writeFileSync(join(root, 'old.txt'), lines(20))
    git(root, ['add', '.'])
    git(root, ['commit', '-qm', 'init'])
    git(root, ['mv', 'old.txt', 'new.txt'])
    writeFileSync(join(root, 'new.txt'), lines(20, { at: 10 }))
    git(root, ['add', '-A'])
    git(root, ['commit', '-qm', 'rename'])
    const hash = git(root, ['rev-parse', 'HEAD']).trim()

    const payload = await readFileCommitDiff(context(root), diffUrl({
      mode: 'file-commit-diff',
      hash,
      file: 'new.txt',
      oldFile: 'old.txt',
      context: 'full',
    }), AbortSignal.timeout(5000))
    assert.ok(payload.patch.includes('rename from old.txt'))
    assert.ok(payload.patch.includes('rename to new.txt'))
    assert.equal(payload.patch.match(/^@@ /gm)?.length, 1)
    assert.ok(/^ line 1$/m.test(payload.patch))
    assert.ok(/^ line 20$/m.test(payload.patch))
    assert.ok(payload.patch.includes('+line 10 changed'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('staging a line from the whole-file view uses the same patch indexes', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-full-stage-'))
  try {
    init(root)
    writeFileSync(join(root, 'notes.txt'), lines(30))
    git(root, ['add', '.'])
    git(root, ['commit', '-qm', 'init'])
    writeFileSync(join(root, 'notes.txt'), lines(30, { at: 15 }))

    const full = await readWorkspaceDiff(context(root), diffUrl({
      mode: 'workspace-diff',
      file: 'notes.txt',
      scope: 'unstaged',
      context: 'full',
    }), AbortSignal.timeout(5000))
    // `parseDiff` numbers rows with the same split, so the row of the added
    // line is exactly the patch line index the client sends back.
    const index = full.diff.patch.split('\n').findIndex(line => line === '+line 15 changed')
    assert.ok(index > 0)

    const handler = createWorkspaceActionHandler(context(root))
    const staged = await post(handler, {
      action: 'stage-lines',
      path: root,
      paths: ['notes.txt'],
      lines: [index],
      context: 'full',
    })
    assert.equal(staged.status, 200, JSON.stringify(staged.payload))
    // Only the new line reached the index: the old line was not removed.
    assert.equal(git(root, ['diff', '--cached', '--numstat']).trim(), '1\t0\tnotes.txt')
    assert.ok(git(root, ['diff', '--cached']).includes('+line 15 changed'))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('staging the single whole-file hunk stages the complete change', async () => {
  const root = mkdtempSync(join(tmpdir(), 'dsh-full-hunk-'))
  try {
    init(root)
    writeFileSync(join(root, 'notes.txt'), lines(30))
    git(root, ['add', '.'])
    git(root, ['commit', '-qm', 'init'])
    writeFileSync(join(root, 'notes.txt'), lines(30, { at: 15 }))

    const handler = createWorkspaceActionHandler(context(root))
    const staged = await post(handler, {
      action: 'stage-hunks',
      path: root,
      paths: ['notes.txt'],
      hunks: [0],
      context: 'full',
    })
    assert.equal(staged.status, 200, JSON.stringify(staged.payload))
    assert.equal(git(root, ['diff', '--cached', '--numstat']).trim(), '1\t1\tnotes.txt')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('a truncated patch never ends in the middle of a line', async () => {
  const { truncatePatch } = await import(`${dist}diff-options.js`)
  const capped = truncatePatch('alpha\nbravo\ncharlie\n', 8)
  assert.equal(capped.truncated, true)
  assert.equal(capped.patch, 'alpha')
  const whole = truncatePatch('alpha\nbravo\n', 100)
  assert.equal(whole.truncated, false)
  assert.equal(whole.patch, 'alpha\nbravo\n')
})
