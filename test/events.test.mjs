import test from 'node:test'
import assert from 'node:assert/strict'
import {
  callFacts,
  commandFamily,
  failureReason,
  isProbeCommand,
  isQualityCommand,
  parseApplyPatch,
  parseArguments,
  resultFacts,
  resultPaths,
  severityOf,
  signatureOf,
  textOfContent,
  usageOf,
} from '../src/events.js'

test('textOfContent joins text blocks and ignores reasoning', () => {
  assert.equal(textOfContent([{ type: 'text', text: 'a' }, { type: 'reasoning', text: 'b' }, { type: 'text', text: 'c' }]), 'ac')
  assert.equal(textOfContent([]), null)
  assert.equal(textOfContent(null), null)
})

test('parseArguments accepts objects and refuses oversized payloads', () => {
  assert.deepEqual(parseArguments('{"command":"ls"}'), { command: 'ls' })
  assert.equal(parseArguments('not json'), null)
  assert.equal(parseArguments('[1,2]'), null)
  assert.equal(parseArguments('{"a":"' + 'x'.repeat(70000) + '"}'), null)
})

test('parseApplyPatch understands add, update, delete and move', () => {
  const patch = [
    '*** Begin Patch',
    '*** Add File: a.ts',
    '+x',
    '*** Update File: b.ts',
    '-y',
    '*** Move to: c.ts',
    '*** Delete File: d.ts',
    '*** End Patch',
  ].join('\n')
  assert.deepEqual(parseApplyPatch(patch), [
    { path: 'a.ts', op: 'add', movedTo: null },
    { path: 'b.ts', op: 'update', movedTo: null },
    { path: 'b.ts', op: 'move', movedTo: 'c.ts' },
    { path: 'd.ts', op: 'delete', movedTo: null },
  ])
})

test('callFacts reads apply_patch from the input key', () => {
  const facts = callFacts('apply_patch', JSON.stringify({ input: '*** Add File: x.ts\n' }))
  assert.deepEqual(facts.patchPaths, [{ path: 'x.ts', op: 'add', movedTo: null }])
  const legacy = callFacts('apply_patch', JSON.stringify({ patch: '*** Update File: y.ts\n' }))
  assert.deepEqual(legacy.patchPaths, [{ path: 'y.ts', op: 'update', movedTo: null }])
})

test('callFacts reads shell commands and file tool paths', () => {
  assert.equal(callFacts('bash', JSON.stringify({ command: 'pnpm test' })).command, 'pnpm test')
  assert.deepEqual(callFacts('write', JSON.stringify({ file_path: 'a.ts' })).paths, [{ path: 'a.ts', op: 'write', movedTo: null }])
  assert.deepEqual(callFacts('edit', JSON.stringify({ file_path: 'b.ts' })).paths, [{ path: 'b.ts', op: 'edit', movedTo: null }])
  assert.equal(callFacts('grep', JSON.stringify({ pattern: 'x' })).command, null)
})

test('resultPaths prefers the result meta', () => {
  assert.deepEqual(resultPaths({ path: 'a.ts', operation: 'create' }), [{ path: 'a.ts', op: 'create', movedTo: null }])
  assert.deepEqual(resultPaths({ diffs: [{ path: 'b.ts' }] }), [{ path: 'b.ts', op: 'update', movedTo: null }])
  assert.deepEqual(resultPaths(null), [])
})

test('resultFacts recognizes isError, error and shell exit codes', () => {
  const failed = resultFacts({ message: { isError: true, toolCallId: 'c1', content: [{ type: 'text', text: 'boom' }] } })
  assert.equal(failed.failed, true)
  assert.equal(failed.callId, 'c1')
  assert.equal(failed.reason, 'boom')
  const exit = resultFacts({ message: { toolCallId: 'c2', content: [{ type: 'text', text: 'x\n[exit code: 1]' }] } })
  assert.equal(exit.failed, true)
  assert.equal(exit.exitCode, 1)
  const ok = resultFacts({ message: { toolCallId: 'c3', content: [{ type: 'text', text: 'fine' }] } })
  assert.equal(ok.failed, false)
})

test('failureReason prefers structured error facts and skips the exit marker', () => {
  assert.equal(failureReason('x', null, { code: 'E_1' }), 'E_1')
  const text = 'noise\nAssertionError: expected 1\n[exit code: 1]'
  assert.match(failureReason(text, 1, undefined), /AssertionError/)
})

test('command classification separates quality, probe and generic commands', () => {
  assert.equal(commandFamily('cd /x && pnpm test'), 'pnpm')
  assert.equal(isQualityCommand('pnpm test'), true)
  assert.equal(isQualityCommand('node --test'), true)
  assert.equal(isProbeCommand('grep -R x .'), true)
  assert.equal(isQualityCommand('ls -la'), false)
})

test('severityOf marks probe misses soft and file/test failures hard', () => {
  const probe = { failed: true, exitCode: 1, error: null }
  assert.equal(severityOf({ ...probe, name: 'grep' }, { name: 'grep', command: 'grep x .' }), 'soft')
  assert.equal(severityOf({ ...probe, name: 'bash' }, { name: 'bash', command: 'pnpm test' }), 'hard')
  assert.equal(severityOf({ ...probe, name: 'edit' }, { name: 'edit', command: null }), 'hard')
  assert.equal(severityOf({ ...probe, name: 'read' }, { name: 'read', command: null }), 'soft')
})

test('signatureOf is stable for the same shell command', () => {
  assert.equal(signatureOf({ name: 'bash', command: 'pnpm  test' }), signatureOf({ name: 'bash', command: 'pnpm test' }))
  assert.notEqual(signatureOf({ name: 'bash', command: 'pnpm test' }), signatureOf({ name: 'bash', command: 'pnpm build' }))
})

test('usageOf keeps the cache breakdown and only falls back to a sum', () => {
  assert.deepEqual(usageOf({ inputTokens: 10, outputTokens: 5, cacheReadTokens: 100 }), { input: 10, output: 5, cacheRead: 100, cacheWrite: 0, total: 115 })
  assert.equal(usageOf({ inputTokens: 10, outputTokens: 5, totalTokens: 999 }).total, 999)
  assert.equal(usageOf(null), null)
})
