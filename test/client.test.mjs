import test from 'node:test'
import assert from 'node:assert/strict'

/**
 * The browser half is a `window.__ModuleLoader__` factory, not a plain ESM
 * module. Install the tiniest loader + React stubs, import it once, and call
 * the pure chart helpers the factory exposes under `__test`.
 */
let definition
globalThis.window = {
  __ModuleLoader__: {
    load(value) {
      definition = value
    },
  },
}
const ReactStub = {
  createElement: () => null,
  Fragment: Symbol('react.fragment'),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
  useRef: (initial) => ({ current: initial }),
  useSyncExternalStore: (subscribe, get) => get(),
  Component: class {},
}
await import('../client.js')
assert.equal(definition?.id, 'dsh-session-brief')
const client = definition.factory((specifier) => {
  if (specifier === 'react') return ReactStub
  throw new Error(`unexpected require('${specifier}')`)
})
const chart = client.__test

test('the factory exposes the Cordis contract and the chart helpers', () => {
  assert.deepEqual(client.inject, ['slots', 'locale'])
  assert.equal(typeof client.apply, 'function')
  assert.equal(typeof chart.niceMax, 'function')
  assert.equal(typeof chart.sparklinePath, 'function')
  assert.equal(typeof chart.donutSegments, 'function')
})

test('niceMax never returns zero and lands on a friendly step', () => {
  assert.equal(chart.niceMax([]), 1)
  assert.equal(chart.niceMax([0, 0]), 1)
  assert.equal(chart.niceMax([1, 2, 3]), 5)
  assert.equal(chart.niceMax([7]), 10)
  assert.equal(chart.niceMax([12]), 15)
  assert.equal(chart.niceMax([47]), 50)
  assert.equal(chart.niceMax([250]), 300)
  assert.equal(chart.niceMax([-4, Number.NaN]), 1)
})

test('clamp keeps values inside the range', () => {
  assert.equal(chart.clamp(-1, 0, 1), 0)
  assert.equal(chart.clamp(2, 0, 1), 1)
  assert.equal(chart.clamp(0.25, 0, 1), 0.25)
})

test('sparklinePath handles empty, single and multi-point series', () => {
  assert.deepEqual(chart.sparklinePath([]), { line: '', area: '', points: [] })

  const single = chart.sparklinePath([3], { width: 10, height: 10, padding: 1 })
  assert.equal(single.points.length, 1)
  assert.equal(single.points[0].x, 1)
  assert.match(single.line, /^M1,/)

  const series = chart.sparklinePath([0, 5, 10], { width: 22, height: 12, padding: 1 })
  assert.equal(series.points.length, 3)
  assert.ok(series.points[0].y > series.points[1].y)
  assert.ok(series.points[1].y > series.points[2].y)
  assert.ok(series.area.endsWith('Z'))
  assert.match(series.area, /L/)
})

test('sparklinePath keeps a flat series on the baseline', () => {
  const flat = chart.sparklinePath([0, 0], { width: 10, height: 10, padding: 1 })
  assert.equal(flat.points[0].y, 9)
  assert.equal(flat.points[1].y, 9)
})

test('donutSegments builds arcs that add up to one circumference', () => {
  const radius = 10
  const { total, segments } = chart.donutSegments([
    { key: 'input', value: 30 },
    { key: 'output', value: 10 },
    { key: 'cacheRead', value: 0 },
  ], radius)
  assert.equal(total, 40)
  assert.equal(segments.length, 2)
  assert.equal(segments[0].fraction, 0.75)
  assert.equal(segments[1].fraction, 0.25)
  const circumference = 2 * Math.PI * radius
  assert.ok(Math.abs(segments[0].length + segments[1].length - circumference) < 1e-9)
  assert.equal(segments[0].offset, -0)
  assert.ok(segments[1].offset < 0)
})

test('donutSegments degrades to an empty chart when there is no data', () => {
  assert.deepEqual(chart.donutSegments([], 10), { total: 0, segments: [] })
  assert.deepEqual(chart.donutSegments([{ key: 'a', value: 0 }], 10), { total: 0, segments: [] })
})

test('tokenParts keeps order and drops zero segments', () => {
  const parts = chart.tokenParts({ input: 10, output: 0, cacheRead: 5, cacheWrite: 1 })
  assert.deepEqual(parts, [
    { key: 'input', value: 10 },
    { key: 'cacheRead', value: 5 },
    { key: 'cacheWrite', value: 1 },
  ])
})

test('tokenParts falls back to the reported total', () => {
  assert.deepEqual(chart.tokenParts({ total: 42 }), [{ key: 'total', value: 42 }])
  assert.deepEqual(chart.tokenParts({}), [])
})

test('tokenTotal prefers the segment sum over the reported total', () => {
  assert.equal(chart.tokenTotal({ input: 10, output: 5, total: 999 }), 15)
  assert.equal(chart.tokenTotal({ total: 12 }), 12)
  assert.equal(chart.tokenTotal(undefined), 0)
})

test('cacheReusePercent reports cache reads as a bounded share of the total', () => {
  assert.equal(chart.cacheReusePercent({ input: 30, output: 20, cacheRead: 50, cacheWrite: 0 }), 50)
  assert.equal(chart.cacheReusePercent({ input: 10, cacheRead: 90 }), 90)
  assert.equal(chart.cacheReusePercent({ input: 75, cacheRead: 25, total: 100 }), 25)
  assert.equal(chart.cacheReusePercent({}), null)
  assert.equal(chart.cacheReusePercent(undefined), null)
})

test('filterTurns searches prompts, outcomes, edits, commands and failures', () => {
  const turns = [
    { n: 1, prompts: ['fix login'], outcome: 'done', edits: [], fails: 0, compacted: false },
    { n: 2, prompts: ['run tests'], outcome: 'two failures', edits: ['src/auth.ts'], fails: 2, compacted: true },
    { n: 3, prompts: ['tidy docs'], outcome: 'done', edits: [], fails: 0, compacted: false },
  ]
  const context = {
    commands: [{ turn: 2, text: 'pnpm test --filter auth' }, { turn: 1, text: 'git status' }],
    failures: [{ turn: 2, label: 'pnpm test', reason: 'AssertionError' }],
  }

  assert.deepEqual(chart.filterTurns(turns, '', 'all').map((turn) => turn.n), [1, 2, 3])
  assert.deepEqual(chart.filterTurns(turns, 'AUTH', 'all', context).map((turn) => turn.n), [2])
  assert.deepEqual(chart.filterTurns(turns, 'git status', 'all', context).map((turn) => turn.n), [1])
  assert.deepEqual(chart.filterTurns(turns, 'assertion AUTH', 'all', context).map((turn) => turn.n), [2])
  assert.deepEqual(chart.filterTurns(turns, '', 'failures', context).map((turn) => turn.n), [2])
  assert.deepEqual(chart.filterTurns(turns, '', 'edits', context).map((turn) => turn.n), [2])
  assert.deepEqual(chart.filterTurns(turns, '', 'compacted', context).map((turn) => turn.n), [2])
  assert.deepEqual(chart.filterTurns(turns, '', 'unknown', context).map((turn) => turn.n), [1, 2, 3])
  assert.deepEqual(chart.filterTurns(turns, 'nothing', 'all', context), [])
  assert.deepEqual(chart.filterTurns(undefined, '', 'all', context), [])
})

test('resumeOriginSelector only decorates this plugin resume messages', () => {
  const source = { kind: 'session-brief' }
  assert.equal(chart.resumeOriginSelector({ kind: 'user', source }), source)
  assert.equal(chart.resumeOriginSelector({ kind: 'user', source: { kind: 'user' } }), null)
  assert.equal(chart.resumeOriginSelector({ kind: 'steering', source }), null)
  assert.equal(chart.resumeOriginSelector({ kind: 'user' }), null)
  assert.equal(chart.resumeOriginSelector(undefined), null)
})

test('the English and Chinese dictionaries carry the same keys', () => {
  assert.deepEqual(
    Object.keys(chart.preview.DICT.en).sort(),
    Object.keys(chart.preview.DICT.zh).sort(),
  )
  for (const key of ['search', 'filterAll', 'filterFailures', 'filterEdits', 'filterCompacted', 'compactions', 'cacheReuse', 'resumeOrigin']) {
    assert.equal(typeof chart.preview.DICT.en[key], 'string')
    assert.equal(typeof chart.preview.DICT.zh[key], 'string')
  }
})

test('failureMix splits hard, soft and resolved failures', () => {
  const mix = chart.failureMix([
    { severity: 'hard', resolved: false },
    { severity: 'hard', resolved: true },
    { severity: 'soft', resolved: false },
  ])
  assert.deepEqual(mix, { hard: 2, soft: 1, resolved: 1, total: 3 })
  assert.deepEqual(chart.failureMix([]), { hard: 0, soft: 0, resolved: 0, total: 0 })
})

test('topFiles sorts by edits, breaks ties by path and respects the limit', () => {
  const rows = chart.topFiles([
    { path: 'b.js', edits: 2 },
    { path: 'a.js', edits: 4 },
    { path: 'c.js', edits: 2 },
    { path: '', edits: 99 },
    null,
  ], 2)
  assert.deepEqual(rows.map((row) => row.path), ['a.js', 'b.js'])
  assert.equal(rows[0].edits, 4)
})

test('percent and the formatters stay bounded', () => {
  assert.equal(chart.percent(1, 4), 25)
  assert.equal(chart.percent(1, 0), 0)
  assert.equal(chart.formatTokens(0), '0')
  assert.equal(chart.formatTokens(999), '999')
  assert.equal(chart.formatTokens(1500), '1.5k')
  assert.equal(chart.formatTokens(15000), '15k')
  assert.equal(chart.formatTokens(1500000), '1.5M')
  assert.equal(chart.formatDuration(1500), '2s')
  assert.equal(chart.formatDuration(120_000), '2m')
  assert.equal(chart.formatDuration(3_720_000), '1h 2m')
})

test('formatDuration guards non-finite values and omits a zero minute', () => {
  assert.equal(chart.formatDuration(Infinity), '0s')
  assert.equal(chart.formatDuration(Number.NaN), '0s')
  assert.equal(chart.formatDuration(-500), '0s')
  assert.equal(chart.formatDuration(3_600_000), '1h')
  assert.equal(chart.formatDuration(3_660_000), '1h 1m')
})

test('describeEnd localizes the turn end state', () => {
  const t = (key) => key
  assert.equal(chart.describeEnd(t, { end: 'completed' }), 'completed')
  assert.equal(chart.describeEnd(t, { end: 'open' }), 'openTurn')
  assert.equal(chart.describeEnd(t, { end: 'aborted', interrupted: true }), 'interrupted')
  assert.equal(chart.describeEnd(t, { end: 'error' }), 'failed')
  assert.equal(chart.describeEnd(t, { end: 'weird' }), 'weird')
  assert.equal(chart.describeEnd(t, null), 'openTurn')
})

test('turnTone maps the turn end state onto a chart tone', () => {
  assert.equal(chart.turnTone({ end: 'completed' }), 'ok')
  assert.equal(chart.turnTone({ end: 'open' }), 'open')
  assert.equal(chart.turnTone({ end: 'error' }), 'error')
  assert.equal(chart.turnTone({ end: 'aborted', interrupted: true }), 'warn')
  assert.equal(chart.turnTone(undefined), 'error')
})
