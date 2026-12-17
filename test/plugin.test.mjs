import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as plugin from '../index.js'
import { fold, simpleTurn } from '../test-support/fixture.mjs'

const CONFIG = {
  enabled: true,
  journalMode: 'private',
  journalMinTurns: 3,
  resume: true,
  resumeWithinDays: 7,
  resumeMinTurns: 3,
  resumeMaxChars: 1200,
  includeCommands: true,
  includeFiles: true,
}

function stateWith(turns = 3, cwd) {
  const events = []
  for (let turn = 1; turn <= turns; turn += 1) events.push(...simpleTurn(turn, `p${turn}`, `o${turn}`, turn * 10))
  return fold(events, cwd === undefined ? {} : { cwd })
}

function fakeContext(options = {}) {
  const listeners = new Map()
  const commands = []
  let definition = null
  let currentState = options.state ?? stateWith(3, options.cwd)
  const session = {
    id: options.sessionId ?? 'session-aaaaaaaa-1111-2222-3333-444444444444',
    header: {
      id: options.sessionId ?? 'session-aaaaaaaa-1111-2222-3333-444444444444',
      createdAt: 1_700_000_000_000,
      cwd: options.cwd ?? '/work/project',
      isSeeded: options.isSeeded ?? false,
      ...(options.parentSession === undefined ? {} : { parentSession: options.parentSession }),
      ...(options.origin === undefined ? {} : { origin: options.origin }),
    },
    inheritedEventCount: options.inheritedEventCount ?? 0,
    ownEvents: () => options.ownEvents ?? [],
  }
  const handle = { stateOf: () => currentState }
  const context = {
    on(name, listener) {
      listeners.set(name, listener)
    },
    inject(deps, callback) {
      callback({
        effect: (factory) => factory(),
        commands: {
          register(entry) {
            commands.push(entry)
            return () => {}
          },
        },
      })
    },
    get(name) {
      if (name === 'sessionProjections') {
        return {
          register(value) {
            definition = value
            if (options.thenable === true) {
              return {
                then(resolve, reject) { return Promise.resolve(handle).then(resolve, reject) },
                catch(reject) { return Promise.resolve(handle).catch(reject) },
                finally(callback) { return Promise.resolve(handle).finally(callback) },
              }
            }
            return Promise.resolve(handle)
          },
        }
      }
      if (name === 'agents') return { get: () => ({ session }) }
      if (name === 'workingDirectory') return { get: () => session.header.cwd }
      return undefined
    },
    logger: options.logger ?? { warn() {}, debug() {}, info() {} },
    effect(factory) {
      return factory()
    },
  }
  return {
    ctx: context,
    listeners,
    commands,
    session,
    getDefinition: () => definition,
    setState: (next) => {
      currentState = next
    },
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 60))

test('the plugin exports the manifest fields the harness reads', () => {
  assert.equal(plugin.name, 'dsh-session-brief')
  assert.deepEqual(plugin.inject, ['sessionProjections', 'commands'])
  assert.equal(plugin.PROJECTION_KEY, 'sessionBrief')
  assert.equal(typeof plugin.apply, 'function')
  assert.ok(plugin.Config !== undefined)
})

test('apply registers the projection, both lifecycle listeners and /brief', () => {
  const fake = fakeContext()
  plugin.apply(fake.ctx, CONFIG)
  const definition = fake.getDefinition()
  assert.equal(definition.key, 'sessionBrief')
  assert.equal(definition.stateVersion, 2)
  assert.equal(typeof definition.init, 'function')
  assert.equal(typeof definition.apply, 'function')
  assert.equal(typeof definition.wire.view, 'function')
  assert.equal(definition.wire.summary, false)
  assert.equal(typeof fake.listeners.get('session/event'), 'function')
  assert.equal(typeof fake.listeners.get('agent/created'), 'function')
  assert.equal(fake.commands.length, 1)
  assert.equal(fake.commands[0].name, 'brief')
  assert.deepEqual(fake.commands[0].input, { hint: '[status|markdown|journal|resume on|off]' })
})

test('/brief status reports the folded numbers', async () => {
  const fake = fakeContext()
  plugin.apply(fake.ctx, CONFIG)
  const handler = fake.commands[0].handler
  const result = await handler({ agent: { id: fake.session.id }, rawInput: '' })
  assert.equal(result.kind, 'success')
  assert.match(result.text, /Session brief: 3 turns/)
  assert.match(result.text, /journal: private/)
  assert.match(result.text, /resume: on/)
})

test('/brief markdown returns the copyable handoff', async () => {
  const fake = fakeContext()
  plugin.apply(fake.ctx, CONFIG)
  const result = await fake.commands[0].handler({ agent: { id: fake.session.id }, rawInput: 'markdown' })
  assert.equal(result.kind, 'success')
  assert.match(result.text, /## Session handoff/)
  assert.match(result.text, /Goal: p1/)
})

test('/brief toggles the runtime resume and journal modes', async () => {
  const fake = fakeContext()
  plugin.apply(fake.ctx, CONFIG)
  const handler = fake.commands[0].handler
  const off = await handler({ agent: { id: fake.session.id }, rawInput: 'resume off' })
  assert.match(off.text, /resume is now off/)
  const show = await handler({ agent: { id: fake.session.id }, rawInput: 'resume' })
  assert.match(show.text, /resume is off/)
  const journal = await handler({ agent: { id: fake.session.id }, rawInput: 'journal workspace' })
  assert.match(journal.text, /journal mode is now 'workspace'/)
  const disabled = await handler({ agent: { id: fake.session.id }, rawInput: 'off' })
  assert.match(disabled.text, /disabled/)
  const status = await handler({ agent: { id: fake.session.id }, rawInput: 'status' })
  assert.equal(status.kind, 'success')
})

test('/brief errors when the session is missing or the registry is absent', async () => {
  const missing = fakeContext()
  plugin.apply(missing.ctx, CONFIG)
  missing.ctx.get = () => undefined
  const result = await missing.commands[0].handler({ agent: { id: 'nope' }, rawInput: 'status' })
  assert.equal(result.kind, 'error')
  assert.match(result.text, /no live session/)
})

test('a completed turn writes a workspace journal', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'dsb-plugin-'))
  try {
    const fake = fakeContext({ cwd: workspace, state: stateWith(3, workspace) })
    plugin.apply(fake.ctx, { ...CONFIG, journalMode: 'workspace', journalMinTurns: 3 })
    const listener = fake.listeners.get('session/event')
    listener(fake.session, { type: 'turn/end', seq: 40, time: 1_700_000_000_040, data: { turn: 3, reason: { kind: 'completed' } } })
    await flush()
    const dir = join(workspace, '.dsh', 'journal')
    const names = await readdir(dir)
    const journals = names.filter((name) => name.endsWith('.md'))
    assert.equal(journals.length, 1)
    assert.match(journals[0], /^2023-11-14-aaaaaaaa-111\.md$/)
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('journal writes are skipped for subagents, forks and short sessions', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'dsb-plugin-'))
  try {
    for (const options of [
      { cwd: workspace, origin: 'subagent' },
      { cwd: workspace, origin: 'side' },
      { cwd: workspace, parentSession: 'session-parent' },
      { cwd: workspace, inheritedEventCount: 5 },
    ]) {
      const fake = fakeContext(options)
      plugin.apply(fake.ctx, { ...CONFIG, journalMode: 'workspace', journalMinTurns: 3 })
      fake.listeners.get('session/event')(fake.session, { type: 'turn/end', seq: 40, time: 1, data: { turn: 3 } })
    }
    const short = fakeContext({ cwd: workspace, state: stateWith(1) })
    plugin.apply(short.ctx, { ...CONFIG, journalMode: 'workspace', journalMinTurns: 3 })
    short.listeners.get('session/event')(short.session, { type: 'turn/end', seq: 40, time: 1, data: { turn: 1 } })
    await flush()
    const dir = join(workspace, '.dsh', 'journal')
    const names = await readdir(dir).catch(() => [])
    assert.equal(names.filter((name) => name.endsWith('.md')).length, 0)
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})

test('a callable thenable projection registration still enables /brief', async () => {
  const fake = fakeContext({ thenable: true })
  plugin.apply(fake.ctx, CONFIG)
  const result = await fake.commands[0].handler({ agent: { id: fake.session.id }, rawInput: 'status' })
  assert.equal(result.kind, 'success')
  assert.match(result.text, /Session brief: 3 turns/)
})

test('agent/created skips resume when no journal exists and never throws', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'dsb-plugin-'))
  try {
    const fake = fakeContext({ cwd: workspace })
    plugin.apply(fake.ctx, { ...CONFIG, journalMode: 'private' })
    const created = fake.listeners.get('agent/created')
    const result = await created({ agent: { session: fake.session, inject() {} }, source: 'startup' })
    assert.equal(result, null)
    const resumed = await created({ agent: { session: fake.session, inject() {} }, source: 'resume' })
    assert.equal(resumed, undefined)
  } finally {
    await rm(workspace, { recursive: true, force: true })
  }
})
