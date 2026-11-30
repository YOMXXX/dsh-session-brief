/**
 * Event → fact extraction. Pure functions over the durable event payloads the
 * Host already committed; unknown shapes degrade to "no fact".
 */
import { collapse, exitCodeOf, normalizePath, stripAnsi, tail } from './text.js'

/** Join every text block of a content array; null when there is no text. */
export function textOfContent(content) {
  if (!Array.isArray(content)) return null
  let text = ''
  let found = false
  for (const block of content) {
    if (block === null || typeof block !== 'object') continue
    if (block.type === 'text' && typeof block.text === 'string') {
      text += block.text
      found = true
    }
  }
  return found ? text : null
}

/** Whether a tool writes files through the file tools this plugin tracks. */
export function isFileTool(name) {
  return FILE_TOOLS.has(name)
}

/** Parse tool-call arguments, refusing oversized or malformed payloads. */
export function parseArguments(raw) {
  if (typeof raw !== 'string' || raw === '' || raw.length > 65536) return null
  try {
    const parsed = JSON.parse(raw)
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

export const FILE_TOOLS = new Set([
  'edit',
  'write',
  'apply_patch',
  'str_replace_editor',
  'notebook_edit',
])

const SHELL_TOOLS = new Set(['bash', 'pwsh'])

/** First positional command token, used for soft/hard classification. */
export function commandFamily(command) {
  if (typeof command !== 'string') return ''
  const single = collapse(command)
  const stripped = single.replace(/^(?:cd\s+\S+\s*&&\s*|export\s+\S+\s*;\s*)*/i, '')
  const token = stripped.split(/[\s;|&]+/).filter(Boolean)[0] ?? ''
  return token.replace(/^[('"]+/, '').toLowerCase()
}

/** Whether the command looks like a test/build/lint run (hard failures). */
export function isQualityCommand(command) {
  if (typeof command !== 'string') return false
  const single = collapse(command)
  return /\b(?:pnpm|npm|yarn|bun)\s+(?:run\s+)?(?:test|build|lint|typecheck|check)\b|\bvitest\b|\bjest\b|\bpytest\b|\bcargo\s+test\b|\bgo\s+test\b|\bnode\s+--test\b|\btsc\b|\beslint\b|\bruff\b|\bbiome\b|\bmake\s+(?:test|check)\b|\bgh\s+pr\s+checks\b/i.test(single)
}

/** Whether the command is expected to exit non-zero for "no match" (soft). */
export function isProbeCommand(command) {
  const family = commandFamily(command)
  return ['grep', 'rg', 'egrep', 'fgrep', 'test', '[', 'ls', 'find', 'fd'].includes(family)
}

/** Parse an apply_patch body into normalized file operations. */
export function parseApplyPatch(text) {
  if (typeof text !== 'string' || text === '') return []
  const ops = []
  let current = null
  for (const line of text.split(/\r?\n/)) {
    const add = /^\*\*\* Add File: (.+)$/.exec(line)
    const update = /^\*\*\* Update File: (.+)$/.exec(line)
    const remove = /^\*\*\* Delete File: (.+)$/.exec(line)
    const move = /^\*\*\* Move to: (.+)$/.exec(line)
    if (add !== null) {
      current = add[1].trim()
      ops.push({ path: current, op: 'add', movedTo: null })
      continue
    }
    if (update !== null) {
      current = update[1].trim()
      ops.push({ path: current, op: 'update', movedTo: null })
      continue
    }
    if (remove !== null) {
      ops.push({ path: remove[1].trim(), op: 'delete', movedTo: null })
      current = null
      continue
    }
    if (move !== null && current !== null) {
      ops.push({ path: current, op: 'move', movedTo: move[1].trim() })
    }
  }
  return ops.slice(0, 40)
}

/** Extract the file facts a tool call intends to write, before it runs. */
export function callFacts(name, rawArguments) {
  const args = parseArguments(rawArguments)
  const fact = { name, command: null, paths: [], patchPaths: [] }
  if (args === null) return fact
  if (SHELL_TOOLS.has(name) && typeof args.command === 'string') fact.command = args.command
  if (name === 'apply_patch') {
    const patch = typeof args.input === 'string' ? args.input : typeof args.patch === 'string' ? args.patch : ''
    fact.patchPaths = parseApplyPatch(tail(patch, 512 * 1024))
    return fact
  }
  if (FILE_TOOLS.has(name)) {
    for (const key of ['file_path', 'path', 'filePath', 'notebook_path']) {
      if (typeof args[key] === 'string' && args[key].trim() !== '') {
        fact.paths.push({ path: args[key].trim(), op: name, movedTo: null })
        break
      }
    }
  }
  return fact
}

/** File paths the result itself reports as successfully written. */
export function resultPaths(meta) {
  const out = []
  if (meta === null || typeof meta !== 'object') return out
  if (typeof meta.path === 'string' && meta.path !== '') out.push({ path: meta.path, op: meta.operation ?? 'write', movedTo: null })
  if (Array.isArray(meta.diffs)) {
    for (const diff of meta.diffs) {
      if (diff !== null && typeof diff === 'object' && typeof diff.path === 'string' && diff.path !== '') {
        out.push({ path: diff.path, op: 'update', movedTo: null })
      }
    }
  }
  return out.slice(0, 40)
}

/** Whether a result is a failure and why, including shell exit codes. */
export function resultFacts(data) {
  const message = data?.message ?? {}
  const error = data?.error
  const text = textOfContent(message.content) ?? ''
  const exitCode = exitCodeOf(text)
  const stopped = data?.meta !== null && typeof data?.meta === 'object' && data.meta.stopped === true
  const failed = message.isError === true || (error !== null && error !== undefined) || (exitCode !== null && exitCode > 0) || stopped
  return {
    failed,
    text,
    exitCode,
    error,
    stopped,
    reason: failureReason(text, exitCode, error),
    callId: typeof message.toolCallId === 'string' ? message.toolCallId : null,
  }
}

/** Pick the most useful one-line failure reason from a result body. */
export function failureReason(text, exitCode, error) {
  if (error !== null && error !== undefined && typeof error === 'object') {
    const reason = typeof error.reason === 'string' ? error.reason : null
    const code = typeof error.code === 'string' ? error.code : null
    const message = typeof error.message === 'string' ? error.message : null
    const chosen = reason ?? message ?? code
    if (typeof chosen === 'string' && chosen.trim() !== '') return collapse(stripAnsi(chosen)).slice(0, 160)
  }
  const clean = stripAnsi(typeof text === 'string' ? text : '')
  const lines = tail(clean, 2048).split('\n').map((line) => line.trim()).filter((line) => line !== '')
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index]
    if (line.startsWith('[exit code:')) continue
    if (/error|fail|exception|denied|not found|refused|timeout|traceback|panic/i.test(line)) {
      return collapse(line).slice(0, 160)
    }
  }
  const last = lines[lines.length - 1]
  if (typeof last === 'string' && last !== '') return collapse(last).slice(0, 160)
  return exitCode !== null ? `exit code ${exitCode}` : 'command failed'
}

/** Split a failure into an exploratory miss (soft) and a real break (hard). */
export function severityOf(fact, call) {
  const name = call?.name ?? fact.name
  const command = call?.command ?? ''
  if (FILE_TOOLS.has(name)) return 'hard'
  if (SHELL_TOOLS.has(name)) {
    if (isQualityCommand(command)) return 'hard'
    if (isProbeCommand(command) && fact.exitCode === 1) return 'soft'
    return 'hard'
  }
  if (name === 'read' || name === 'glob' || name === 'grep' || name === 'list') return 'soft'
  return 'hard'
}

/** A stable key used to resolve an earlier failure when the same call succeeds. */
export function signatureOf(call) {
  if (call === null || call === undefined) return ''
  if (call.command !== null && call.command !== '') return `${call.name}:${collapse(call.command).slice(0, 200)}`
  if (Array.isArray(call.paths) && call.paths.length > 0) {
    return `${call.name}:${call.paths.map((entry) => entry.path).sort().join(',')}`
  }
  return `${call.name}:`
}

/** Normalize usage numbers; a missing total falls back to the sum of parts. */
export function usageOf(usage) {
  if (usage === null || typeof usage !== 'object') return null
  const number = (value) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : 0)
  const input = number(usage.inputTokens)
  const output = number(usage.outputTokens)
  const cacheRead = number(usage.cacheReadTokens)
  const cacheWrite = number(usage.cacheWriteTokens)
  const reported = usage.totalTokens
  const total = typeof reported === 'number' && Number.isFinite(reported) && reported >= 0
    ? Math.round(reported)
    : input + output + cacheRead + cacheWrite
  return { input, output, cacheRead, cacheWrite, total }
}

/** Normalize one model-supplied path against the call-time directory. */
export function normalizeCallPath(entry, cwd) {
  const path = normalizePath(entry.path, cwd)
  if (path === null) return null
  return { ...entry, path, movedTo: entry.movedTo === null ? null : normalizePath(entry.movedTo, cwd) }
}
