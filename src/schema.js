/**
 * Hand-written projection schemas.
 *
 * The projection service only calls `parse()` on the state and on the client
 * view, so the plugin ships no schema dependency: a malformed checkpoint or a
 * foreign value degrades to a clean, bounded state instead of throwing.
 */

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const num = (value, fallback = 0) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)
const str = (value, fallback = '') => (typeof value === 'string' ? value : fallback)
const bool = (value) => value === true

function tokens(value) {
  const record = isRecord(value) ? value : {}
  return {
    input: num(record.input),
    output: num(record.output),
    cacheRead: num(record.cacheRead),
    cacheWrite: num(record.cacheWrite),
    total: num(record.total),
  }
}

function turn(value) {
  const record = isRecord(value) ? value : {}
  return {
    n: num(record.n),
    at: num(record.at),
    endAt: typeof record.endAt === 'number' && Number.isFinite(record.endAt) ? record.endAt : null,
    ms: num(record.ms),
    prompts: Array.isArray(record.prompts) ? record.prompts.slice(0, 2).map((item) => str(item).slice(0, 200)) : [],
    promptCount: num(record.promptCount),
    tools: num(record.tools),
    edits: Array.isArray(record.edits) ? record.edits.slice(0, 8).map((item) => str(item)) : [],
    cmds: num(record.cmds),
    fails: num(record.fails),
    hardFails: num(record.hardFails),
    outcome: typeof record.outcome === 'string' && record.outcome !== '' ? record.outcome.slice(0, 220) : null,
    interrupted: bool(record.interrupted),
    tokens: tokens(record.tokens),
    end: str(record.end, 'open'),
    errorCode: typeof record.errorCode === 'string' ? record.errorCode : null,
    compacted: bool(record.compacted),
    startSeq: record.startSeq === null || record.startSeq === undefined ? null : num(record.startSeq),
    endSeq: record.endSeq === null || record.endSeq === undefined ? null : num(record.endSeq),
  }
}

function file(value) {
  const record = isRecord(value) ? value : {}
  return {
    path: str(record.path).slice(0, 500),
    edits: num(record.edits),
    lastTurn: num(record.lastTurn),
    op: str(record.op, 'edit'),
    deleted: bool(record.deleted),
    movedTo: typeof record.movedTo === 'string' ? record.movedTo.slice(0, 500) : null,
  }
}

function failure(value) {
  const record = isRecord(value) ? value : {}
  return {
    id: str(record.id),
    turn: num(record.turn),
    kind: str(record.kind, 'tool'),
    tool: str(record.tool, 'tool'),
    label: str(record.label).slice(0, 160),
    reason: str(record.reason).slice(0, 200),
    severity: record.severity === 'soft' ? 'soft' : 'hard',
    resolved: bool(record.resolved),
    signature: str(record.signature).slice(0, 260),
    seq: num(record.seq),
  }
}

function command(value) {
  const record = isRecord(value) ? value : {}
  return {
    turn: num(record.turn),
    text: str(record.text).slice(0, 160),
    failed: bool(record.failed),
    callId: str(record.callId),
    seq: num(record.seq),
  }
}

function todo(value) {
  const record = isRecord(value) ? value : {}
  return {
    content: str(record.content).slice(0, 140),
    status: record.status === 'in_progress' || record.status === 'completed' ? record.status : 'pending',
  }
}

function openItem(value) {
  const record = isRecord(value) ? value : {}
  return { kind: str(record.kind, 'item'), text: str(record.text).slice(0, 180) }
}

function call(value) {
  const record = isRecord(value) ? value : {}
  const paths = Array.isArray(record.paths)
    ? record.paths.slice(0, 40).map((entry) => ({
      path: str(entry?.path).slice(0, 500),
      op: str(entry?.op, 'edit'),
      movedTo: typeof entry?.movedTo === 'string' ? entry.movedTo.slice(0, 500) : null,
    }))
    : []
  const patchPaths = Array.isArray(record.patchPaths)
    ? record.patchPaths.slice(0, 40).map((entry) => ({
      path: str(entry?.path).slice(0, 500),
      op: str(entry?.op, 'update'),
      movedTo: typeof entry?.movedTo === 'string' ? entry.movedTo.slice(0, 500) : null,
    }))
    : []
  return {
    callId: str(record.callId),
    name: str(record.name, 'tool'),
    command: typeof record.command === 'string' ? record.command.slice(0, 500) : null,
    signature: str(record.signature).slice(0, 260),
    turn: num(record.turn),
    seq: num(record.seq),
    paths,
    patchPaths,
  }
}

function seen(value) {
  const record = isRecord(value) ? value : {}
  return { callId: str(record.callId), seq: num(record.seq) }
}

function stats(value) {
  const record = isRecord(value) ? value : {}
  return {
    turns: num(record.turns),
    tools: num(record.tools),
    edits: num(record.edits),
    files: num(record.files),
    failures: num(record.failures),
    hardFailures: num(record.hardFailures),
    turnErrors: num(record.turnErrors),
    commands: num(record.commands),
    ms: num(record.ms),
    tokens: tokens(record.tokens),
  }
}

function totals(value) {
  const record = isRecord(value) ? value : {}
  return {
    turns: num(record.turns),
    files: num(record.files),
    failures: num(record.failures),
    commands: num(record.commands),
    todos: num(record.todos),
  }
}

/** Internal state, including the call ledger and the inherited fork cut. */
export const StateSchema = {
  /** @param {unknown} value */
  parse(value) {
    const record = isRecord(value) ? value : {}
    const state = {
      v: 2,
      inheritedEventCount: Math.max(0, Math.trunc(num(record.inheritedEventCount))),
      offers: record.offers !== false,
      subagent: bool(record.subagent),
      fork: bool(record.fork),
      title: str(record.title).slice(0, 160),
      goal: str(record.goal).slice(0, 240),
      cwd: str(record.cwd).slice(0, 1000),
      startedAt: num(record.startedAt),
      updatedAt: num(record.updatedAt),
      planMode: bool(record.planMode),
      openTurn: record.openTurn === null || record.openTurn === undefined ? null : num(record.openTurn),
      turns: Array.isArray(record.turns) ? record.turns.slice(-30).map(turn) : [],
      files: Array.isArray(record.files) ? record.files.slice(-60).map(file) : [],
      failures: Array.isArray(record.failures) ? record.failures.slice(-10).map(failure) : [],
      commands: Array.isArray(record.commands) ? record.commands.slice(-20).map(command) : [],
      todos: Array.isArray(record.todos) ? record.todos.slice(-20).map(todo) : [],
      pendingPrompts: Array.isArray(record.pendingPrompts) ? record.pendingPrompts.slice(0, 3).map((item) => str(item).slice(0, 160)) : [],
      calls: Array.isArray(record.calls) ? record.calls.slice(-64).map(call) : [],
      seenResults: Array.isArray(record.seenResults) ? record.seenResults.slice(-128).map(seen) : [],
      shadowed: Array.isArray(record.shadowed) ? record.shadowed.slice(-500).map((seq) => num(seq)) : [],
      stats: stats(record.stats),
      totals: totals(record.totals),
      filesIncomplete: true,
    }
    return state
  },
}

/** Client-facing view: never carries the call ledger or inherited internals. */
export const ViewSchema = {
  /** @param {unknown} value */
  parse(value) {
    const record = isRecord(value) ? value : {}
    return {
      v: 2,
      title: str(record.title).slice(0, 160),
      goal: str(record.goal).slice(0, 240),
      planMode: bool(record.planMode),
      subagent: bool(record.subagent),
      fork: bool(record.fork),
      compactions: num(record.compactions),
      stats: stats(record.stats),
      totals: totals(record.totals),
      open: Array.isArray(record.open) ? record.open.slice(0, 8).map(openItem) : [],
      turns: Array.isArray(record.turns) ? record.turns.slice(-12).map(turn) : [],
      files: Array.isArray(record.files) ? record.files.slice(-24).map(file) : [],
      failures: Array.isArray(record.failures) ? record.failures.slice(-6).map(failure) : [],
      commands: Array.isArray(record.commands) ? record.commands.slice(-8).map(command) : [],
      todos: Array.isArray(record.todos) ? record.todos.slice(-10).map(todo) : [],
      filesIncomplete: true,
      handoff: str(record.handoff).slice(0, 2600),
      journalMode: str(record.journalMode, 'private'),
    }
  },
}
