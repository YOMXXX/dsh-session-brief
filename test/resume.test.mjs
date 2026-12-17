import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  alreadyInjected,
  buildResumeText,
  eligibleForResume,
  readResumeJournal,
  resumeAgent,
} from '../src/resume.js'
import { writeJournal } from '../src/journal.js'
import { openItems } from '../src/brief.js'
import { fold, simpleTurn } from '../test-support/fixture.mjs'
import { createUserMessage } from '../test-support/dsh-llm.mjs'

const CONFIG = {
  enabled: true,
  resume: true,
  journalMode: 'private',
  resumeWithinDays: 7,
  resumeMinTurns: 3,
  resumeMaxChars: 1200,
  journalMinTurns: 3,
}

function stateWith(turns = 3) {
  const events = []
  for (let turn = 1; turn <= turns; turn += 1) events.push(...simpleTurn(turn, `p${turn}`, `o${turn}`, turn * 10))
  return fold(events)
}

function fakeAgent(header, options = {}) {
  const injected = []
  const session = {
    header,
    inheritedEventCount: options.inheritedEventCount ?? 0,
    ownEvents: () => options.events ?? [],
  }
  return {
    injected,
    agent: {
      session,
      inject(message) {
        if (options.throwOnInject === true) throw new Error('nope')
        injected.push(message)
      },
    },
  }
}

test('eligibleForResume only accepts a fresh human startup session', () => {
  const base = { source: 'startup', agent: { session: { header: { origin: undefined } } } }
  assert.equal(eligibleForResume(base, CONFIG), true)
  assert.equal(eligibleForResume({ ...base, source: 'resume' }, CONFIG), false)
  assert.equal(eligibleForResume(base, { ...CONFIG, enabled: false }), false)
  assert.equal(eligibleForResume(base, { ...CONFIG, resume: false }), false)
  assert.equal(eligibleForResume(base, CONFIG, { resume: false }), false)
  assert.equal(eligibleForResume({ ...base, agent: { session: { header: { origin: 'subagent' } } } }, CONFIG), false)
  assert.equal(eligibleForResume({ ...base, agent: { session: { header: { origin: 'side' } } } }, CONFIG), false)
  assert.equal(eligibleForResume({ ...base, agent: { session: { header: { parentSession: 'session-p' } } } }, CONFIG), false)
  assert.equal(eligibleForResume({ ...base, agent: { session: { header: {}, inheritedEventCount: 3 } } }, CONFIG), false)
})

test('alreadyInjected detects this plugin source kind', () => {
  assert.equal(alreadyInjected({ ownEvents: () => [] }), false)
  assert.equal(alreadyInjected({ ownEvents: () => [{ type: 'user/message', data: { source: { kind: 'user' } } }] }), false)
  assert.equal(alreadyInjected({ ownEvents: () => [{ type: 'user/message', data: { source: { kind: 'session-brief' } } }] }), true)
  assert.equal(alreadyInjected({}), false)
})

test('buildResumeText keeps the journal text bounded', () => {
  const text = buildResumeText({
    path: '/home/u/.dsh/session-brief/a/x.md',
    meta: { title: 'T', updatedAt: '2026-11-30 10:00Z', turns: 3 },
    text: 'dsh-session-brief: v2\n\n## Resume\n- Goal: g\n- Open items: a; b\n',
  }, { maxChars: 400 })
  assert.match(text, /Workspace journal — previous session "T"/)
  assert.match(text, /- Goal: g/)
  assert.match(text, /Full brief: \/home\/u/)
  assert.ok(text.length <= 400)
})

test('resumeAgent injects one source-tagged context message', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsb-resume-'))
  const workspace = await mkdtemp(join(tmpdir(), 'dsb-ws-'))
  try {
    const state = stateWith(3)
    const header = { id: 'session-aaaaaaaa-1111-2222-3333-444444444444', createdAt: 1_700_000_000_000, cwd: workspace }
    await writeJournal(state, header, { mode: 'private', cwd: workspace, home, open: openItems(state) })
    const fake = fakeAgent({ id: 'session-bbbbbbbb-1111-2222-3333-444444444444', createdAt: Date.now(), cwd: workspace })
    const text = await resumeAgent({
      agent: fake.agent,
      config: CONFIG,
      runtime: { journalMode: 'private' },
      workingDirectory: { get: () => workspace },
      createMessage: createUserMessage,
      now: Date.now(),
      home,
    })
    assert.equal(fake.injected.length, 1)
    assert.equal(fake.injected[0].source.kind, 'session-brief')
    assert.match(text, /Workspace journal/)
    assert.ok(text.length <= CONFIG.resumeMaxChars)
  } finally {
    await rm(home, { recursive: true, force: true })
    await rm(workspace, { recursive: true, force: true })
  }
})

test('resumeAgent skips an already-injected session and an empty workspace', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'dsb-ws-'))
  try {
    const seen = fakeAgent(
      { id: 'session-cccccccc-1111-2222-3333-444444444444', createdAt: Date.now(), cwd: workspace },
      { events: [{ type: 'user/message', data: { source: { kind: 'session-brief' } } }] },
    )
    const injected = await resumeAgent({
      agent: seen.agent,
      config: CONFIG,
      runtime: { journalMode: 'private' },
      workingDirectory: { get: () => workspace },
      createMessage: createUserMessage,
      now: Date.now(),
    })
    assert.equal(injected, null)
    assert.equal(seen.injected.length, 0)
    const empty = fakeAgent({ id: 'session-dddddddd-1111-2222-3333-444444444444', createdAt: Date.now(), cwd: workspace })
    const none = await resumeAgent({
      agent: empty.agent,
      config: CONFIG,
      runtime: { journalMode: 'private' },
      workingDirectory: { get: () => workspace },
      createMessage: createUserMessage,
      now: Date.now(),
    })
    assert.equal(none, null)
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('resumeAgent tolerates an inject throw and a missing session', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'dsb-ws-'))
  try {
    const state = stateWith(3)
    const header = { id: 'session-aaaaaaaa-1111-2222-3333-444444444444', createdAt: 1_700_000_000_000, cwd: workspace }
    await writeJournal(state, header, { mode: 'private', cwd: workspace, home: join(workspace, 'home'), open: openItems(state) })
    const fake = fakeAgent({ id: 'session-eeeeeeee-1111-2222-3333-444444444444', createdAt: Date.now(), cwd: workspace }, { throwOnInject: true })
    const text = await resumeAgent({
      agent: fake.agent,
      config: { ...CONFIG, journalMode: 'private' },
      runtime: { journalMode: 'private' },
      workingDirectory: { get: () => workspace },
      createMessage: createUserMessage,
      now: Date.now(),
      home: join(workspace, 'home'),
    })
    assert.equal(text, null)
    assert.equal(await resumeAgent({ agent: null, config: CONFIG, runtime: {}, workingDirectory: null, createMessage: createUserMessage }), null)
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('readResumeJournal maps the mode and thresholds', async () => {
  const home = await mkdtemp(join(tmpdir(), 'dsb-home-'))
  const workspace = await mkdtemp(join(tmpdir(), 'dsb-ws-'))
  try {
    assert.equal(await readResumeJournal({ journalMode: 'private', cwd: workspace, home, withinDays: 7, minTurns: 3 }), null)
    const state = stateWith(3)
    const header = { id: 'session-aaaaaaaa-1111-2222-3333-444444444444', createdAt: 1_700_000_000_000, cwd: workspace }
    await writeJournal(state, header, { mode: 'private', cwd: workspace, home, open: openItems(state) })
    const record = await readResumeJournal({ journalMode: 'private', cwd: workspace, home, withinDays: 7, minTurns: 3, now: Date.now() })
    assert.notEqual(record, null)
    assert.match(record.meta.sessionId, /^session-/)
  } finally {
    await rm(home, { recursive: true, force: true })
    await rm(workspace, { recursive: true, force: true })
  }
})
