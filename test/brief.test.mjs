import test from 'node:test'
import assert from 'node:assert/strict'
import { applyBrief, createView, freezeAtTurn, initBrief, openItems } from '../src/brief.js'
import { StateSchema, ViewSchema } from '../src/schema.js'
import { assistant, call, ev, fold, header, result, simpleTurn, user } from '../test-support/fixture.mjs'

test('initBrief records the fork cut, subagent flag and empty totals', () => {
  const state = initBrief(header({ origin: 'subagent' }), 0)
  assert.equal(state.subagent, true)
  assert.equal(state.fork, false)
  assert.equal(state.stats.turns, 0)
  assert.equal(state.filesIncomplete, true)
  const forked = initBrief(header({ parentSession: 'session-parent' }), 5)
  assert.equal(forked.fork, true)
  assert.equal(forked.inheritedEventCount, 5)
})

test('only real user messages become goal and prompts', () => {
  const state = fold([
    ev('turn/start', { turn: 1 }, 1),
    ev('user/message', { role: 'user', content: [{ type: 'text', text: 'The user switched this session to plan mode.' }], source: { kind: 'plan-mode' } }, 2),
    ev('user/message', { role: 'user', content: [{ type: 'text', text: 'time context' }], source: { kind: 'time-context' } }, 3),
    user('build the plugin', 4),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 5),
  ])
  assert.equal(state.goal, 'build the plugin')
  assert.deepEqual(state.turns[0].prompts, ['build the plugin'])
  assert.equal(state.turns[0].promptCount, 1)
})

test('a prompt before turn/start is attached to the next turn', () => {
  const state = fold([
    user('first', 1),
    ev('turn/start', { turn: 1 }, 2),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 3),
  ])
  assert.deepEqual(state.turns[0].prompts, ['first'])
  assert.equal(state.openTurn, null)
})

test('steering keeps the first and the latest prompt with a count', () => {
  const state = fold([
    ev('turn/start', { turn: 1 }, 1),
    user('A', 2),
    user('B', 3),
    user('C', 4),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 5),
  ])
  assert.deepEqual(state.turns[0].prompts, ['A', 'C'])
  assert.equal(state.turns[0].promptCount, 3)
  assert.equal(state.goal, 'A')
})

test('outcome is the last assistant message text, null when it is a tool call', () => {
  const state = fold([
    ev('turn/start', { turn: 1 }, 1),
    user('do it', 2),
    assistant('starting work', 1, 3),
    assistant(null, 1, 4),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 5),
  ])
  assert.equal(state.turns[0].outcome, null)
})

test('usage keeps input, output and cache parts', () => {
  const state = fold(simpleTurn(1, 'go', 'done', 1, {
    usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 100, totalTokens: 115 },
  }))
  assert.deepEqual(state.turns[0].tokens, { input: 10, output: 5, cacheRead: 100, cacheWrite: 0, total: 115 })
  assert.equal(state.stats.tokens.total, 115)
})

test('stats.ms accumulates ended turn durations exactly once', () => {
  const state = fold(simpleTurn(1, 'a', 'b', 1))
  assert.equal(state.stats.ms, 3)
  const duplicate = applyBrief(state, ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 4))
  assert.equal(duplicate.stats.ms, 3)
})

test('a shell exit code is a failure even when isError is false', () => {
  const state = fold([
    ev('turn/start', { turn: 1 }, 1),
    user('run tests', 2),
    call('bash', { command: 'pnpm test' }, 1, 3, 'c1'),
    result('c1', 'FAIL src/a.test.ts\n[exit code: 1]', 1, 4),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 5),
  ])
  assert.equal(state.failures.length, 1)
  assert.equal(state.failures[0].severity, 'hard')
  assert.equal(state.turns[0].fails, 1)
  assert.equal(state.commands[0].failed, true)
})

test('a probe miss is soft and stays out of open items', () => {
  const state = fold([
    ev('turn/start', { turn: 1 }, 1),
    user('look', 2),
    call('grep', { pattern: 'x' }, 1, 3, 'c1'),
    result('c1', 'no matches\n[exit code: 1]', 1, 4),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 5),
  ])
  assert.equal(state.failures[0].severity, 'soft')
  assert.equal(openItems(state).some((item) => item.kind === 'failure'), false)
})

test('a later successful run resolves the earlier failure', () => {
  const state = fold([
    ev('turn/start', { turn: 1 }, 1),
    user('run tests', 2),
    call('bash', { command: 'pnpm test' }, 1, 3, 'c1'),
    result('c1', 'FAIL\n[exit code: 1]', 1, 4),
    call('bash', { command: 'pnpm test' }, 1, 5, 'c2'),
    result('c2', 'ok', 1, 6),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 7),
  ])
  assert.equal(state.failures.length, 1)
  assert.equal(state.failures[0].resolved, true)
  assert.equal(openItems(state).some((item) => item.kind === 'failure'), false)
})

test('files are counted only for a successful file-tool result', () => {
  const state = fold([
    ev('turn/start', { turn: 1 }, 1),
    user('write', 2),
    call('write', { file_path: 'src/a.ts' }, 1, 3, 'c1'),
    result('c1', 'ok', 1, 4, { meta: { path: 'src/a.ts', operation: 'create' } }),
    call('write', { file_path: 'src/b.ts' }, 1, 5, 'c2'),
    result('c2', 'denied', 1, 6, { isError: true }),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 7),
  ])
  assert.deepEqual(state.files.map((file) => file.path), ['/work/project/src/a.ts'])
  assert.equal(state.stats.files, 1)
  assert.equal(state.stats.edits, 1)
})

test('apply_patch add and move are parsed from the call input', () => {
  const patch = [
    '*** Begin Patch',
    '*** Add File: src/new.ts',
    '*** Update File: src/old.ts',
    '*** Move to: src/moved.ts',
    '*** End Patch',
  ].join('\n')
  const state = fold([
    ev('turn/start', { turn: 1 }, 1),
    user('patch', 2),
    call('apply_patch', { input: patch }, 1, 3, 'c1'),
    result('c1', 'ok', 1, 4),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 5),
  ])
  const paths = state.files.map((file) => file.path).sort()
  assert.deepEqual(paths, [
    '/work/project/src/moved.ts',
    '/work/project/src/new.ts',
    '/work/project/src/old.ts',
  ])
  const old = state.files.find((file) => file.path.endsWith('/old.ts'))
  assert.equal(old.deleted, true)
  assert.equal(old.movedTo, '/work/project/src/moved.ts')
})

test('bash edits are not guessed and filesIncomplete stays true', () => {
  const state = fold([
    ev('turn/start', { turn: 1 }, 1),
    user('shell edit', 2),
    call('bash', { command: 'sed -i s/a/b/ src/a.ts' }, 1, 3, 'c1'),
    result('c1', 'ok', 1, 4, { meta: { path: 'ignored-because-shell' } }),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 5),
  ])
  assert.equal(state.files.length, 0)
  assert.equal(state.filesIncomplete, true)
})

test('fork cut skips every inherited event', () => {
  const parent = [1, 2, 3].flatMap((turn) => simpleTurn(turn, `parent ${turn}`, `done ${turn}`, turn * 10))
  const child = simpleTurn(4, 'child work', 'child done', 100)
  const state = fold([...parent, ...child], { parentSession: 'session-parent', isSeeded: true }, 40)
  assert.equal(state.turns.length, 1)
  assert.equal(state.turns[0].n, 4)
  assert.equal(state.goal, 'child work')
  assert.equal(state.files.length, 0)
  assert.equal(state.stats.turns, 1)
})

test('compaction checkpoints are not prompts and shadowed turns are marked', () => {
  const state = fold([
    ...simpleTurn(1, 'first', 'done', 1),
    ev('compaction/summary', { shadowedSeqs: [2, 3] }, 8),
    ev('user/message', { role: 'user', content: [{ type: 'text', text: 'checkpoint' }], source: { kind: 'compact-checkpoint' } }, 9),
    ...simpleTurn(2, 'second', 'done', 10),
  ])
  assert.equal(state.turns[0].compacted, true)
  assert.deepEqual(state.turns.map((turn) => turn.prompts), [['first'], ['second']])
  const view = createView({ journalMode: 'private' })(state)
  assert.equal(view.compactions, 1)
  assert.equal(ViewSchema.parse(view).compactions, 1)
})

test('a replaced tool result is counted once', () => {
  const state = fold([
    ev('turn/start', { turn: 1 }, 1),
    user('run', 2),
    call('bash', { command: 'false' }, 1, 3, 'c1'),
    result('c1', 'x\n[exit code: 1]', 1, 4),
    result('c1', 'y\n[exit code: 1]', 1, 4),
    ev('turn/end', { turn: 1, reason: { kind: 'completed' } }, 5),
  ])
  assert.equal(state.failures.length, 1)
  assert.equal(state.stats.failures, 1)
})

test('array caps keep totals counting beyond the cap', () => {
  const events = []
  for (let turn = 1; turn <= 35; turn += 1) events.push(...simpleTurn(turn, `p${turn}`, `o${turn}`, turn * 10))
  const state = fold(events)
  assert.equal(state.turns.length, 30)
  assert.equal(state.stats.turns, 35)
  assert.equal(state.totals.turns, 35)
  assert.equal(state.turns[29].n, 35)
})

test('open items surface todos, hard failures and a failed turn', () => {
  const state = fold([
    ...simpleTurn(1, 'start', 'ok', 1),
    ev('todo/write', { todos: [{ content: 'finish M2', status: 'in_progress' }] }, 8),
    ev('turn/start', { turn: 2 }, 9),
    user('run', 10),
    call('bash', { command: 'pnpm build' }, 2, 11, 'c1'),
    result('c1', 'boom\n[exit code: 2]', 2, 12),
    ev('turn/end', { turn: 2, reason: { kind: 'error', error: { code: 'E_BUILD' } } }, 13),
    ev('plan/mode', { active: true }, 14),
  ])
  const items = openItems(state)
  assert.equal(items.some((item) => item.kind === 'todo'), true)
  assert.equal(items.some((item) => item.kind === 'failure'), true)
  assert.equal(items.some((item) => item.kind === 'turn'), true)
  assert.equal(items.some((item) => item.kind === 'plan'), true)
})

test('unknown and inherited events keep the same state reference', () => {
  const state = initBrief(header(), 0)
  assert.equal(applyBrief(state, ev('mystery/event', {}, 1)), state)
  const forked = initBrief(header(), 10)
  assert.equal(applyBrief(forked, ev('turn/start', { turn: 9 }, 2)), forked)
})

test('the view is cached by state reference and bounded', () => {
  const events = []
  for (let turn = 1; turn <= 20; turn += 1) events.push(...simpleTurn(turn, `p${turn}`, `o${turn}`, turn * 10))
  const state = fold(events)
  const view = createView({ journalMode: 'private' })
  const first = view(state)
  assert.equal(view(state), first)
  assert.equal(first.turns.length, 12)
  assert.equal(first.journalMode, 'private')
  assert.equal(typeof first.handoff, 'string')
  assert.ok(first.handoff.length <= 2400)
  assert.equal(first.stats.turns, 20)
})

test('freezeAtTurn excludes later turns and keeps counters consistent', () => {
  const first = simpleTurn(1, 'one', 'done', 1)
  const second = simpleTurn(2, 'two', 'done', 10)
  const state = fold([...first, ...second])
  const frozen = freezeAtTurn(state, 1)
  assert.equal(frozen.turns.length, 1)
  assert.equal(frozen.stats.turns, 1)
  assert.equal(frozen.stats.files, 0)
  assert.ok(frozen.stats.ms >= 0)
})

test('the state and view schemas sanitize foreign values', () => {
  const state = StateSchema.parse({ turns: [{ n: 1, prompts: ['x', 'y', 'z'] }], files: [{ path: 'a' }], __proto__: { polluted: true } })
  assert.equal(state.turns[0].prompts.length, 2)
  assert.equal(state.files[0].path, 'a')
  assert.equal({}.polluted, undefined)
  const view = ViewSchema.parse({ handoff: 'x'.repeat(5000), open: new Array(20).fill({ kind: 'todo', text: 't' }) })
  assert.equal(view.open.length, 8)
  assert.equal(view.handoff.length, 2600)
  const withFiles = ViewSchema.parse({ stats: { files: 7 }, files: [{ path: 'a', edits: 1 }] })
  assert.equal(withFiles.stats.files, 7)
  assert.equal(withFiles.files.length, 1)
})

test('the view keeps the files stat and file entries', () => {
  const view = ViewSchema.parse({
    stats: { files: 7, turns: 2 },
    files: [{ path: 'src/a.ts', edits: 3, lastTurn: 1 }],
  })
  assert.equal(view.stats.files, 7)
  assert.equal(view.files.length, 1)
  assert.equal(view.files[0].path, 'src/a.ts')
  assert.equal(view.files[0].edits, 3)
})
