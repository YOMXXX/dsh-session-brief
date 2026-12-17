/**
 * The `sessionBrief` fold: committed events in, one bounded deterministic
 * brief out. Inherited fork events are skipped exactly like the official
 * action-card projection; every array is capped while the totals keep counting.
 */
import {
  callFacts,
  commandFamily,
  isFileTool,
  isProbeCommand,
  isQualityCommand,
  normalizeCallPath,
  resultFacts,
  resultPaths,
  severityOf,
  signatureOf,
  textOfContent,
  usageOf,
} from './events.js'
import { displayPath, exitCodeOf, oneLine, truncate } from './text.js'
import { handoffMarkdown } from './markdown.js'

export const MAX_TURNS = 30
export const MAX_FILES = 60
export const MAX_FAILURES = 10
export const MAX_COMMANDS = 20
export const MAX_TODOS = 20
export const MAX_CALLS = 64
export const MAX_PROMPTS = 2
export const MAX_SHADOWED = 500
export const MAX_VIEW_TURNS = 12
export const MAX_VIEW_FILES = 24
export const MAX_VIEW_FAILURES = 6
export const MAX_VIEW_COMMANDS = 8
export const MAX_VIEW_TODOS = 10

const EMPTY_TOKENS = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 }

const number = (value, fallback = 0) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)
const string = (value, fallback = '') => (typeof value === 'string' ? value : fallback)

/** Create the fold's empty state for one Session. */
export function initBrief(header, inheritedEventCount = 0) {
  const created = number(header?.createdAt, 0)
  const inherited = Math.max(0, Math.trunc(number(inheritedEventCount, 0)))
  return {
    v: 2,
    inheritedEventCount: inherited,
    offers: header?.origin !== 'subagent',
    subagent: header?.origin === 'subagent',
    fork: typeof header?.parentSession === 'string' || inherited > 0,
    title: '',
    goal: '',
    cwd: string(header?.cwd),
    startedAt: created,
    updatedAt: created,
    planMode: false,
    openTurn: null,
    turns: [],
    files: [],
    failures: [],
    commands: [],
    todos: [],
    pendingPrompts: [],
    calls: [],
    seenResults: [],
    shadowed: [],
    stats: {
      turns: 0,
      tools: 0,
      edits: 0,
      files: 0,
      failures: 0,
      hardFailures: 0,
      turnErrors: 0,
      commands: 0,
      ms: 0,
      tokens: { ...EMPTY_TOKENS },
    },
    totals: { turns: 0, files: 0, failures: 0, commands: 0, todos: 0 },
    filesIncomplete: true,
  }
}

function newTurn(n, at, startSeq) {
  return {
    n,
    at,
    endAt: null,
    ms: 0,
    prompts: [],
    promptCount: 0,
    tools: 0,
    edits: [],
    cmds: 0,
    fails: 0,
    hardFails: 0,
    outcome: null,
    interrupted: false,
    tokens: { ...EMPTY_TOKENS },
    end: 'open',
    errorCode: null,
    compacted: false,
    startSeq,
    endSeq: null,
  }
}

function cloneTurn(turn) {
  return { ...turn, prompts: [...turn.prompts], edits: [...turn.edits], tokens: { ...turn.tokens } }
}

function findTurnIndex(state, n) {
  for (let index = state.turns.length - 1; index >= 0; index -= 1) {
    if (state.turns[index].n === n) return index
  }
  return -1
}

function replaceTurn(state, index, turn) {
  const turns = state.turns.slice()
  turns[index] = turn
  return { ...state, turns }
}

function capTurns(turns) {
  return turns.length > MAX_TURNS ? turns.slice(turns.length - MAX_TURNS) : turns
}

function withTurn(state, n, time, seq) {
  const index = findTurnIndex(state, n)
  if (index >= 0) {
    const turn = cloneTurn(state.turns[index])
    if (turn.at === 0) turn.at = time
    if (turn.startSeq === null) turn.startSeq = seq
    return { state: replaceTurn(state, index, turn), turn, index, created: false }
  }
  const turn = newTurn(n, time, seq)
  const turns = capTurns([...state.turns, turn])
  const kept = turns.length === state.turns.length + 1 ? turn : turns[turns.length - 1]
  return {
    state: {
      ...state,
      turns,
      openTurn: state.openTurn === null ? n : state.openTurn,
      stats: { ...state.stats, turns: state.stats.turns + 1 },
      totals: { ...state.totals, turns: state.totals.turns + 1 },
    },
    turn: kept,
    index: turns.length - 1,
    created: true,
  }
}

function addPrompt(turn, text) {
  const prompts = turn.prompts.slice()
  if (prompts.length < MAX_PROMPTS) prompts.push(text)
  else prompts[prompts.length - 1] = text
  return { ...turn, prompts, promptCount: turn.promptCount + 1 }
}

function addTokens(left, right) {
  return {
    input: left.input + right.input,
    output: left.output + right.output,
    cacheRead: left.cacheRead + right.cacheRead,
    cacheWrite: left.cacheWrite + right.cacheWrite,
    total: left.total + right.total,
  }
}

function findCall(state, callId) {
  for (let index = state.calls.length - 1; index >= 0; index -= 1) {
    if (state.calls[index].callId === callId) return { call: state.calls[index], index }
  }
  return { call: null, index: -1 }
}

function capCalls(calls) {
  return calls.length > MAX_CALLS ? calls.slice(calls.length - MAX_CALLS) : calls
}

function upsertFile(state, entry, turn) {
  const path = entry.path
  if (typeof path !== 'string' || path === '') return state
  const files = state.files.slice()
  const index = files.findIndex((file) => file.path === path)
  let created = false
  if (index >= 0) {
    files[index] = {
      ...files[index],
      edits: files[index].edits + 1,
      lastTurn: turn,
      op: entry.op ?? files[index].op,
      deleted: entry.op === 'delete' || entry.op === 'move',
      movedTo: entry.movedTo ?? files[index].movedTo,
    }
  } else {
    created = true
    files.push({
      path,
      edits: 1,
      lastTurn: turn,
      op: entry.op ?? 'edit',
      deleted: entry.op === 'delete' || entry.op === 'move',
      movedTo: entry.movedTo ?? null,
    })
  }
  let next = {
    ...state,
    files: files.length > MAX_FILES ? files.slice(files.length - MAX_FILES) : files,
    stats: { ...state.stats, edits: state.stats.edits + 1 },
  }
  if (created) {
    next = {
      ...next,
      stats: { ...next.stats, files: next.stats.files + 1 },
      totals: { ...next.totals, files: next.totals.files + 1 },
    }
  }
  return next
}

function addFailure(state, failure, turnIndex) {
  const failures = [...state.failures, failure]
  const hard = failure.severity === 'hard'
  const base = {
    ...state,
    failures: failures.length > MAX_FAILURES ? failures.slice(failures.length - MAX_FAILURES) : failures,
    stats: {
      ...state.stats,
      failures: state.stats.failures + 1,
      hardFailures: state.stats.hardFailures + (hard ? 1 : 0),
    },
    totals: { ...state.totals, failures: state.totals.failures + 1 },
  }
  if (turnIndex < 0 || state.turns[turnIndex] === undefined) return base
  const turn = cloneTurn(state.turns[turnIndex])
  turn.fails += 1
  if (hard) turn.hardFails += 1
  return replaceTurn(base, turnIndex, turn)
}

function resolveFailures(state, signature) {
  if (signature === '') return state
  let changed = false
  const failures = state.failures.map((failure) => {
    if (failure.resolved || failure.signature !== signature) return failure
    changed = true
    return { ...failure, resolved: true }
  })
  return changed ? { ...state, failures } : state
}

function markCommandFailed(state, callId) {
  let changed = false
  const commands = state.commands.map((entry) => {
    if (entry.callId !== callId || entry.failed) return entry
    changed = true
    return { ...entry, failed: true }
  })
  return changed ? { ...state, commands } : state
}

function addCommand(state, entry) {
  const commands = [...state.commands, entry]
  return {
    ...state,
    commands: commands.length > MAX_COMMANDS ? commands.slice(commands.length - MAX_COMMANDS) : commands,
    stats: { ...state.stats, commands: state.stats.commands + 1 },
    totals: { ...state.totals, commands: state.totals.commands + 1 },
  }
}

function touch(state, time) {
  return time > state.updatedAt ? { ...state, updatedAt: time } : state
}

function sanitizeTodos(value) {
  if (!Array.isArray(value)) return []
  const out = []
  for (const item of value.slice(-MAX_TODOS)) {
    if (item === null || typeof item !== 'object') continue
    const content = oneLine(item.content, 120)
    if (content === '') continue
    const status = item.status === 'in_progress' || item.status === 'completed' ? item.status : 'pending'
    out.push({ content, status })
  }
  return out
}

function markCompacted(state, shadowedSeqs) {
  if (!Array.isArray(shadowedSeqs) || shadowedSeqs.length === 0) return state
  const shadowed = state.shadowed.concat(shadowedSeqs.filter((seq) => Number.isFinite(seq)))
  const kept = shadowed.length > MAX_SHADOWED ? shadowed.slice(shadowed.length - MAX_SHADOWED) : shadowed
  const set = new Set(kept)
  let changed = false
  const turns = state.turns.map((turn) => {
    if (turn.compacted) return turn
    const start = turn.startSeq
    const end = turn.endSeq
    if (typeof start !== 'number' || typeof end !== 'number') return turn
    for (const seq of set) {
      if (seq >= start && seq <= end) {
        changed = true
        return { ...turn, compacted: true }
      }
    }
    return turn
  })
  return changed ? { ...state, shadowed: kept, turns } : { ...state, shadowed: kept }
}

/** Fold one committed event; ignored events return the same state reference. */
export function applyBrief(state, event) {
  if (event === null || typeof event !== 'object' || typeof event.seq !== 'number') return state
  if (state.inheritedEventCount > 0 && event.seq < state.inheritedEventCount) return state
  const time = number(event.time, state.updatedAt)
  const data = event.data
  switch (event.type) {
    case 'turn/start': {
      const n = number(data?.turn, 0)
      if (n <= 0) return state
      const applied = withTurn(state, n, time, event.seq)
      let turn = applied.turn
      let next = applied.state
      if (!applied.created && applied.index >= 0) {
        turn = cloneTurn(next.turns[applied.index])
        turn.at = time
        turn.end = 'open'
        turn.endAt = null
        turn.ms = 0
        next = replaceTurn(next, applied.index, turn)
      }
      if (state.pendingPrompts.length > 0) {
        for (const prompt of state.pendingPrompts) turn = addPrompt(turn, prompt)
        next = replaceTurn(next, applied.index, turn)
      }
      return touch({ ...next, openTurn: n, pendingPrompts: [], startedAt: state.startedAt || time }, time)
    }
    case 'turn/end': {
      const n = number(data?.turn, 0)
      const index = findTurnIndex(state, n)
      if (index < 0) return state
      const turn = cloneTurn(state.turns[index])
      const kind = typeof data?.reason?.kind === 'string' ? data.reason.kind : 'completed'
      turn.endAt = time
      turn.ms = Math.max(0, time - turn.at)
      turn.end = kind
      turn.endSeq = event.seq
      if (kind === 'error') {
        const code = typeof data?.reason?.error?.code === 'string' ? data.reason.error.code : null
        turn.errorCode = code
      }
      if (kind === 'interrupted') turn.interrupted = true
      const counted = kind === 'error' || kind === 'blocked' || kind === 'max-tokens'
      const previousMs = state.turns[index]?.ms ?? 0
      return touch({
        ...replaceTurn(state, index, turn),
        openTurn: null,
        stats: {
          ...state.stats,
          ms: state.stats.ms + Math.max(0, turn.ms - previousMs),
          ...(counted ? { turnErrors: state.stats.turnErrors + 1 } : {}),
        },
      }, time)
    }
    case 'user/message': {
      const source = data?.source
      if (source === null || typeof source !== 'object' || source.kind !== 'user') return state
      const prompt = oneLine(textOfContent(data.content) ?? '', 140)
      if (prompt === '') return state
      const goal = state.goal === '' ? truncate(prompt, 200) : state.goal
      if (state.openTurn === null) {
        const pending = state.pendingPrompts.length < 3
          ? [...state.pendingPrompts, prompt]
          : [...state.pendingPrompts.slice(0, 2), prompt]
        return touch({ ...state, pendingPrompts: pending, goal }, time)
      }
      const index = findTurnIndex(state, state.openTurn)
      if (index < 0) return touch({ ...state, goal }, time)
      const turn = addPrompt(cloneTurn(state.turns[index]), prompt)
      return touch({ ...replaceTurn(state, index, turn), goal }, time)
    }
    case 'assistant/message': {
      const n = number(data?.turn, 0)
      if (n <= 0) return state
      const applied = withTurn(state, n, time, event.seq)
      let next = applied.state
      let turn = cloneTurn(next.turns[applied.index])
      turn.outcome = oneLine(textOfContent(data?.message?.content) ?? '', 180) || null
      if (data?.interrupted === true) turn.interrupted = true
      const usage = usageOf(data?.usage)
      if (usage !== null) {
        turn.tokens = addTokens(turn.tokens, usage)
        next = { ...next, stats: { ...next.stats, tokens: addTokens(next.stats.tokens, usage) } }
      }
      return touch(replaceTurn(next, applied.index, turn), time)
    }
    case 'tool/call': {
      const n = number(data?.turn, 0)
      if (n <= 0) return state
      const applied = withTurn(state, n, time, event.seq)
      let next = applied.state
      const callId = string(data?.callId)
      if (callId === '') return state
      const name = string(data?.name, 'tool')
      const facts = callFacts(name, data?.arguments)
      const cwd = state.cwd
      const paths = facts.paths.map((entry) => normalizeCallPath(entry, cwd)).filter((entry) => entry !== null)
      const patchPaths = facts.patchPaths.map((entry) => normalizeCallPath(entry, cwd)).filter((entry) => entry !== null)
      const call = {
        callId,
        name,
        command: facts.command,
        signature: signatureOf({ name, command: facts.command, paths }),
        turn: n,
        seq: event.seq,
        paths,
        patchPaths,
      }
      const calls = capCalls([...next.calls, call])
      let turn = cloneTurn(next.turns[applied.index])
      turn.tools += 1
      next = replaceTurn({ ...next, calls, stats: { ...next.stats, tools: next.stats.tools + 1 } }, applied.index, turn)
      if (facts.command !== null) {
        turn = cloneTurn(next.turns[applied.index])
        turn.cmds += 1
        next = replaceTurn(next, applied.index, turn)
        next = addCommand(next, {
          turn: n,
          text: oneLine(facts.command, 120),
          failed: false,
          callId,
          seq: event.seq,
        })
      }
      return touch(next, time)
    }
    case 'tool/result': {
      const facts = resultFacts(data)
      const callId = facts.callId
      const found = callId === null ? { call: null, index: -1 } : findCall(state, callId)
      const call = found.call ?? { callId, name: 'tool', command: null, signature: '', turn: number(data?.turn, 0), paths: [], patchPaths: [] }
      if (callId === null) return state
      const seen = state.seenResults.find((entry) => entry.callId === callId)
      if (seen !== undefined && seen.seq >= event.seq) return state
      const seenResults = [...state.seenResults.filter((entry) => entry.callId !== callId), { callId, seq: event.seq }]
        .slice(-MAX_CALLS * 2)
      const lastTurn = state.turns.length > 0 ? state.turns[state.turns.length - 1].n : 0
      const n = call.turn > 0 ? call.turn : number(data?.turn, lastTurn)
      if (n <= 0) return state
      const applied = withTurn(state, n, time, event.seq)
      let next = { ...applied.state, seenResults }
      if (facts.failed) {
        const severity = severityOf({ ...facts, name: call.name }, call)
        const failure = {
          id: `${callId}:${event.seq}`,
          turn: n,
          kind: 'tool',
          tool: call.name,
          label: call.command !== null && call.command !== '' ? oneLine(call.command, 120) : oneLine(call.name, 120),
          reason: facts.reason,
          severity,
          resolved: false,
          signature: call.signature,
          seq: event.seq,
        }
        next = addFailure(next, failure, applied.index)
        next = markCommandFailed(next, callId)
        return touch(next, time)
      }
      next = resolveFailures(next, call.signature)
      const metaPaths = isFileTool(call.name)
        ? resultPaths(data?.meta).map((entry) => normalizeCallPath(entry, state.cwd)).filter((entry) => entry !== null)
        : []
      const raw = metaPaths.length > 0
        ? [...metaPaths, ...(call.patchPaths ?? [])]
        : [...(call.patchPaths ?? []), ...(call.paths ?? [])]
      const deduped = []
      const keys = new Set()
      for (const entry of raw) {
        const key = `${entry.path}\u0000${entry.op ?? ''}\u0000${entry.movedTo ?? ''}`
        if (keys.has(key)) continue
        keys.add(key)
        deduped.push(entry)
      }
      for (const entry of deduped) {
        if (entry.movedTo !== null && entry.movedTo !== undefined) {
          next = upsertFile(next, { path: entry.path, op: 'move', movedTo: entry.movedTo }, n)
          next = upsertFile(next, { path: entry.movedTo, op: 'add', movedTo: null }, n)
          continue
        }
        next = upsertFile(next, entry, n)
      }
      return touch(next, time)
    }
    case 'todo/write': {
      const todos = sanitizeTodos(data?.todos)
      return touch({ ...state, todos, totals: { ...state.totals, todos: todos.length } }, time)
    }
    case 'session/title': {
      const title = oneLine(data?.title, 120)
      return title === state.title ? state : touch({ ...state, title }, time)
    }
    case 'plan/mode': {
      const active = data?.active === true
      return active === state.planMode ? state : touch({ ...state, planMode: active }, time)
    }
    case 'working-directory/change': {
      const cwd = string(data?.cwd)
      return cwd === '' || cwd === state.cwd ? state : touch({ ...state, cwd }, time)
    }
    case 'compaction/summary': {
      return touch(markCompacted(state, data?.shadowedSeqs), time)
    }
    case 'command/done': {
      if (data?.kind !== 'error') return state
      const n = state.openTurn ?? (state.turns.length > 0 ? state.turns[state.turns.length - 1].n : 0)
      if (n <= 0) return state
      const applied = withTurn(state, n, time, event.seq)
      const failure = {
        id: `command:${event.seq}`,
        turn: n,
        kind: 'command',
        tool: 'command',
        label: oneLine(data?.name ?? 'command', 120),
        reason: oneLine(data?.error ?? data?.message ?? 'command failed', 160),
        severity: 'hard',
        resolved: false,
        signature: '',
        seq: event.seq,
      }
      return touch(addFailure(applied.state, failure, applied.index), time)
    }
    case 'job/settled': {
      const failed = data?.failed === true || data?.error !== undefined || data?.status === 'failed'
      if (!failed) return state
      const n = state.openTurn ?? (state.turns.length > 0 ? state.turns[state.turns.length - 1].n : 0)
      if (n <= 0) return state
      const applied = withTurn(state, n, time, event.seq)
      const failure = {
        id: `job:${event.seq}`,
        turn: n,
        kind: 'job',
        tool: 'job',
        label: oneLine(data?.label ?? data?.name ?? 'background job', 120),
        reason: oneLine(data?.error?.message ?? data?.error ?? 'job failed', 160),
        severity: 'hard',
        resolved: false,
        signature: '',
        seq: event.seq,
      }
      return touch(addFailure(applied.state, failure, applied.index), time)
    }
    default:
      return state
  }
}

/** Open items shown in the panel and the handoff. */
export function openItems(state) {
  const items = []
  if (state.planMode) items.push({ kind: 'plan', text: 'Plan mode is active.' })
  const hard = state.failures.filter((failure) => !failure.resolved && failure.severity === 'hard').slice(-3).reverse()
  for (const failure of hard) {
    items.push({ kind: 'failure', text: oneLine(`${failure.label} — ${failure.reason}`, 140) })
  }
  const last = state.turns[state.turns.length - 1]
  if (last !== undefined && last.end !== 'open' && last.end !== 'completed' && last.end !== 'forked') {
    items.push({ kind: 'turn', text: `Last turn ended: ${last.end}${last.errorCode === null ? '' : ` (${last.errorCode})`}` })
  }
  for (const todo of state.todos) {
    if (items.length >= 8) break
    if (todo.status === 'pending' || todo.status === 'in_progress') {
      items.push({ kind: 'todo', text: oneLine(todo.content, 140) })
    }
  }
  return items.slice(0, 8)
}

function viewTurn(turn, cwd) {
  return {
    n: turn.n,
    at: turn.at,
    ms: turn.ms,
    prompts: [...turn.prompts],
    promptCount: turn.promptCount,
    tools: turn.tools,
    edits: turn.edits.slice(0, 8).map((path) => displayPath(path, cwd)),
    cmds: turn.cmds,
    fails: turn.fails,
    hardFails: turn.hardFails,
    outcome: turn.outcome,
    end: turn.end,
    errorCode: turn.errorCode,
    compacted: turn.compacted,
    tokens: { ...turn.tokens },
  }
}

/** Build the client view factory; the returned function caches by state reference. */
export function createView(config) {
  const cache = new WeakMap()
  return function view(state) {
    const cached = cache.get(state)
    if (cached !== undefined) return cached
    const cwd = state.cwd
    const turns = state.turns.slice(-MAX_VIEW_TURNS).map((turn) => viewTurn(turn, cwd))
    const files = state.files
      .slice()
      .sort((left, right) => right.lastTurn - left.lastTurn || String(left.path).localeCompare(String(right.path)))
      .slice(0, MAX_VIEW_FILES)
      .map((file) => ({
        path: displayPath(file.path, cwd),
        edits: file.edits,
        lastTurn: file.lastTurn,
        op: file.op,
        deleted: file.deleted,
        movedTo: file.movedTo === null ? null : displayPath(file.movedTo, cwd),
      }))
    const failures = state.failures
      .filter((failure) => !failure.resolved)
      .slice(-MAX_VIEW_FAILURES)
      .map((failure) => ({
        turn: failure.turn,
        kind: failure.kind,
        tool: failure.tool,
        label: failure.label,
        reason: failure.reason,
        severity: failure.severity,
      }))
    const commands = state.commands.slice(-MAX_VIEW_COMMANDS).map((entry) => ({
      turn: entry.turn,
      text: entry.text,
      failed: entry.failed,
    }))
    const todos = state.todos.slice(-MAX_VIEW_TODOS).map((todo) => ({ ...todo }))
    const open = openItems(state)
    const handoff = handoffMarkdown({
      title: state.title,
      goal: state.goal,
      stats: state.stats,
      open,
      turns: state.turns,
      files: config.includeFiles === false ? [] : state.files,
      failures: state.failures,
      cwd,
      subagent: state.subagent,
      fork: state.fork,
      filesIncomplete: state.filesIncomplete,
    }, { cwd, maxChars: 2400 })
    const value = {
      v: state.v,
      title: state.title,
      goal: state.goal,
      planMode: state.planMode,
      subagent: state.subagent,
      fork: state.fork,
      compactions: state.turns.filter((turn) => turn.compacted === true).length,
      stats: { ...state.stats, tokens: { ...state.stats.tokens } },
      totals: { ...state.totals },
      open,
      turns,
      files,
      failures,
      commands,
      todos,
      filesIncomplete: true,
      handoff,
      journalMode: config.journalMode,
    }
    cache.set(state, value)
    return value
  }
}

/**
 * Cut the fold at one completed turn so an async journal write cannot include a
 * turn that started after `turn/end`.
 */
export function freezeAtTurn(state, turn) {
  const turns = state.turns.filter((entry) => entry.n <= turn)
  const files = state.files.filter((entry) => entry.lastTurn <= turn)
  const failures = state.failures.filter((entry) => entry.turn <= turn)
  const commands = state.commands.filter((entry) => entry.turn <= turn)
  const last = turns[turns.length - 1]
  const tokens = turns.reduce((sum, entry) => addTokens(sum, entry.tokens), { ...EMPTY_TOKENS })
  return {
    ...state,
    turns,
    files,
    failures,
    commands,
    openTurn: null,
    updatedAt: last === undefined ? state.updatedAt : Math.max(state.updatedAt, number(last.endAt, last.at)),
    stats: {
      turns: turns.length,
      tools: turns.reduce((sum, entry) => sum + entry.tools, 0),
      edits: turns.reduce((sum, entry) => sum + entry.edits.length, 0),
      files: files.length,
      failures: turns.reduce((sum, entry) => sum + entry.fails, 0),
      hardFailures: turns.reduce((sum, entry) => sum + entry.hardFails, 0),
      turnErrors: turns.filter((entry) => entry.end === 'error' || entry.end === 'blocked' || entry.end === 'max-tokens').length,
      commands: commands.length,
      ms: turns.reduce((sum, entry) => sum + Math.max(0, entry.ms), 0),
      tokens,
    },
    totals: {
      turns: turns.length,
      files: files.length,
      failures: failures.reduce((sum, entry) => sum + 1, 0),
      commands: commands.length,
      todos: state.todos.length,
    },
  }
}

export { commandFamily, isProbeCommand, isQualityCommand, exitCodeOf }
