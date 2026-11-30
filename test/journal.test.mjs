import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  dateKey,
  hashContent,
  journalContent,
  journalDir,
  journalName,
  latestJournal,
  listJournals,
  parseJournalHeader,
  resumeFromJournal,
  resumeSection,
  sid12,
  workspaceKey,
  writeJournal,
} from '../src/journal.js'
import { fold, simpleTurn } from '../test-support/fixture.mjs'
import { openItems } from '../src/brief.js'

async function tempDir() {
  return mkdtemp(join(tmpdir(), 'dsb-journal-'))
}

function stateWith(turns = 3) {
  const events = []
  for (let turn = 1; turn <= turns; turn += 1) events.push(...simpleTurn(turn, `p${turn}`, `o${turn}`, turn * 10))
  return fold(events)
}

function journalHeader(id, cwd, createdAt = 1_700_000_000_000) {
  return { id, createdAt, cwd, version: 4, isSeeded: false }
}

test('workspaceKey is stable and sid12 strips the session prefix', () => {
  assert.equal(workspaceKey('/work/project'), workspaceKey('/work/project/'))
  assert.notEqual(workspaceKey('/work/project'), workspaceKey('/work/other'))
  assert.equal(workspaceKey(''), null)
  assert.equal(sid12('session-aaaaaaaa-1111-2222'), 'aaaaaaaa-111')
  assert.equal(sid12('not-a-session!'), 'not-a-sessio')
  assert.equal(dateKey(0), dateKey(0))
})

test('journal names are deterministic and never contain the raw prefix only', () => {
  const header = { id: 'session-5ef09e77-dd42-473d-9c34-738fe92bb7ee', createdAt: 1_700_000_000_000 }
  const name = journalName(stateWith(1), header)
  assert.match(name, /^\d{4}-\d{2}-\d{2}-5ef09e77-dd4\.md$/)
})

test('journalDir resolves private and workspace modes', () => {
  const home = '/home/u'
  const privateDir = journalDir('private', '/work/project', home)
  assert.match(privateDir, /^\/home\/u\/\.dsh\/session-brief\/[0-9a-f]{12}$/)
  assert.equal(journalDir('workspace', '/work/project', home), '/work/project/.dsh/journal')
  assert.equal(journalDir('off', '/work/project', home), null)
  assert.equal(journalDir('private', '', home), null)
})

test('writeJournal writes a private file with a header and 0600 mode', async () => {
  const home = await tempDir()
  const workspace = await tempDir()
  try {
    const state = stateWith(3)
    const header = journalHeader('session-aaaaaaaa-1111-2222-3333-444444444444', workspace)
    const result = await writeJournal(state, header, { mode: 'private', cwd: workspace, home, open: openItems(state) })
    assert.notEqual(result, null)
    assert.equal(result.skipped, false)
    const content = await readFile(result.path, 'utf8')
    assert.match(content, /^dsh-session-brief: v2/m)
    assert.match(content, new RegExp(`^workspace: ${workspaceKey(workspace)}$`, 'm'))
    const info = await stat(result.path)
    if (process.platform !== 'win32') assert.equal(info.mode & 0o777, 0o600)
  } finally {
    await rm(home, { recursive: true, force: true })
    await rm(workspace, { recursive: true, force: true })
  }
})

test('an unchanged journal is skipped by the content hash', async () => {
  const home = await tempDir()
  const workspace = await tempDir()
  try {
    const state = stateWith(3)
    const header = journalHeader('session-aaaaaaaa-1111-2222-3333-444444444444', workspace)
    const first = await writeJournal(state, header, { mode: 'private', cwd: workspace, home })
    const content = await readFile(first.path, 'utf8')
    const second = await writeJournal(state, header, {
      mode: 'private',
      cwd: workspace,
      home,
      previousHash: hashContent(content),
    })
    assert.equal(second.skipped, true)
  } finally {
    await rm(home, { recursive: true, force: true })
    await rm(workspace, { recursive: true, force: true })
  }
})

test('workspace mode writes into .dsh/journal and seeds .dsh/.gitignore', async () => {
  const workspace = await tempDir()
  try {
    const state = stateWith(3)
    const header = journalHeader('session-bbbbbbbb-1111-2222-3333-444444444444', workspace)
    const result = await writeJournal(state, header, { mode: 'workspace', cwd: workspace, home: workspace })
    assert.equal(result.path.startsWith(join(workspace, '.dsh', 'journal')), true)
    const ignore = await readFile(join(workspace, '.dsh', '.gitignore'), 'utf8')
    assert.match(ignore, /journal\//)
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('parseJournalHeader reads the machine header and resumeSection extracts the tail', () => {
  const text = [
    'dsh-session-brief: v2',
    'session: session-aaaaaaaa',
    'workspace: abcdef123456',
    'created: 1700000000000',
    'updated: 2026-11-30 10:00Z',
    'turns: 4',
    'title: A title',
    '',
    '# body',
    '',
    '## Resume',
    '- Goal: x',
  ].join('\n')
  const meta = parseJournalHeader(text)
  assert.equal(meta.format, 'v2')
  assert.equal(meta.sessionId, 'session-aaaaaaaa')
  assert.equal(meta.workspaceKey, 'abcdef123456')
  assert.equal(meta.turns, 4)
  assert.equal(meta.title, 'A title')
  assert.match(resumeSection(text), /- Goal: x/)
})

test('latestJournal picks the newest valid record and skips foreign ones', async () => {
  const home = await tempDir()
  const workspace = await tempDir()
  try {
    const headerA = journalHeader('session-aaaaaaaa-1111-2222-3333-444444444444', workspace, 1_700_000_000_000)
    const headerB = journalHeader('session-bbbbbbbb-1111-2222-3333-444444444444', workspace, 1_700_000_100_000)
    const state = stateWith(3)
    const dir = journalDir('private', workspace, home)
    await mkdir(dir, { recursive: true })
    const older = await writeJournal(state, headerA, { mode: 'private', cwd: workspace, home })
    const newer = await writeJournal(state, headerB, { mode: 'private', cwd: workspace, home })
    await utimes(older.path, new Date(1_700_000_000_000), new Date(1_700_000_000_000))
    await utimes(newer.path, new Date(1_700_000_100_000), new Date(1_700_000_100_000))
    const record = await latestJournal({ mode: 'private', cwd: workspace, home, now: 1_700_000_200_000, withinDays: 7, minTurns: 3 })
    assert.equal(record.path, newer.path)
    const foreign = await writeFile(join(dir, 'foreign.md'), 'dsh-session-brief: v2\nworkspace: deadbeef0000\nturns: 9\n', 'utf8')
    assert.equal(typeof foreign, 'undefined')
    const record2 = await latestJournal({ mode: 'private', cwd: workspace, home, now: 1_700_000_200_000, withinDays: 7, minTurns: 3 })
    assert.equal(record2.path, newer.path)
  } finally {
    await rm(home, { recursive: true, force: true })
    await rm(workspace, { recursive: true, force: true })
  }
})

test('latestJournal honors minTurns, withinDays and future mtimes', async () => {
  const home = await tempDir()
  const workspace = await tempDir()
  try {
    const header = journalHeader('session-aaaaaaaa-1111-2222-3333-444444444444', workspace)
    const oneTurn = stateWith(1)
    const result = await writeJournal(oneTurn, header, { mode: 'private', cwd: workspace, home })
    assert.equal(await latestJournal({ mode: 'private', cwd: workspace, home, now: 1_700_000_100_000, withinDays: 7, minTurns: 3 }), null)
    const future = await latestJournal({ mode: 'private', cwd: workspace, home, now: 1_000, withinDays: 7, minTurns: 1 })
    assert.equal(future, null)
    const expired = await latestJournal({ mode: 'private', cwd: workspace, home, now: 1_700_000_000_000 + 8 * 24 * 60 * 60 * 1000, withinDays: 7, minTurns: 1 })
    assert.equal(expired, null)
    assert.ok(result !== null)
  } finally {
    await rm(home, { recursive: true, force: true })
    await rm(workspace, { recursive: true, force: true })
  }
})

test('listJournals returns newest first and resumeFromJournal caps its text', async () => {
  const home = await tempDir()
  const workspace = await tempDir()
  try {
    const state = stateWith(3)
    for (const suffix of ['aaaaaaaa', 'bbbbbbbb']) {
      await writeJournal(state, journalHeader(`session-${suffix}-1111-2222`, workspace, 1_700_000_000_000), { mode: 'private', cwd: workspace, home })
    }
    const records = await listJournals({ mode: 'private', cwd: workspace, home, limit: 10 })
    assert.equal(records.length, 2)
    assert.equal(typeof records[0].meta.turns, 'number')
    const text = resumeFromJournal(records[0], { maxChars: 600 })
    assert.ok(text.length <= 600)
    assert.match(text, /Full brief:/)
  } finally {
    await rm(home, { recursive: true, force: true })
    await rm(workspace, { recursive: true, force: true })
  }
})

test('journalContent includes the goal and the open items', () => {
  const state = stateWith(3)
  const content = journalContent(state, journalHeader('session-aaaaaaaa', state.cwd), { cwd: state.cwd, open: openItems(state) })
  assert.match(content, /Goal: p1/)
  assert.match(content, /## Open items/)
})
