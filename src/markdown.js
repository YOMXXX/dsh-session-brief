/**
 * Markdown builders: the copyable handoff, the private journal file and the
 * resume digest. Pure functions over a brief-like object; no I/O, no model.
 */
import { displayPath, escapeInline, neutralizeTags, oneLine, truncate } from './text.js'

const number = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

/** Human duration from milliseconds. */
export function formatDuration(ms) {
  const value = Math.max(0, Math.round(number(ms) / 1000))
  if (value < 60) return `${value}s`
  const minutes = Math.floor(value / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${minutes % 60}m`
}

/** Compact token count: 1.2M, 233k, 987. */
export function formatTokens(value) {
  const tokens = Math.max(0, Math.round(number(value)))
  if (tokens < 1000) return String(tokens)
  if (tokens < 1000000) return `${(tokens / 1000).toFixed(tokens < 10000 ? 1 : 0)}k`
  return `${(tokens / 1000000).toFixed(1)}M`
}

function iso(ms) {
  const value = number(ms)
  if (value <= 0) return 'unknown'
  return `${new Date(value).toISOString().slice(0, 16).replace('T', ' ')}Z`
}

function tokenLine(tokens) {
  const value = tokens ?? {}
  const parts = [
    `in ${formatTokens(value.input)}`,
    `out ${formatTokens(value.output)}`,
    `cached ${formatTokens(value.cacheRead)}`,
  ]
  if (number(value.cacheWrite) > 0) parts.push(`cache-write ${formatTokens(value.cacheWrite)}`)
  return parts.join(' · ')
}

function statLine(stats) {
  const value = stats ?? {}
  return [
    `${number(value.turns)} turns`,
    formatDuration(value.ms),
    `${number(value.files)} files`,
    `${number(value.failures)} failures`,
    tokenLine(value.tokens),
  ].join(' · ')
}

function capText(text, max) {
  if (text.length <= max) return text
  const marker = '\n…(truncated)'
  const limit = Math.max(0, max - marker.length)
  const cut = text.lastIndexOf('\n', limit)
  return `${text.slice(0, cut > 0 ? cut : limit)}${marker}`
}

function inline(value, max = 160) {
  return escapeInline(oneLine(value ?? '', max)).trim() || '—'
}

/** The copyable handoff a user pastes into the next session. */
export function handoffMarkdown(input, options = {}) {
  const cwd = options.cwd ?? ''
  const maxChars = options.maxChars ?? 2400
  const title = inline(input.title, 120)
  const goal = inline(input.goal, 200)
  const lines = [`## Session handoff — ${title === '—' ? 'untitled session' : title}`, '']
  if (goal !== '—') lines.push(`- Goal: ${goal}`)
  lines.push(`- Stats: ${statLine(input.stats)}`)
  if (input.subagent === true) lines.push('- Session: subagent (its edits are part of the parent turn)')
  if (input.fork === true) lines.push('- Session: fork (inherited history is excluded from this brief)')
  const open = Array.isArray(input.open) ? input.open : []
  if (open.length > 0) {
    lines.push('', '### Open items')
    for (const item of open) lines.push(`- ${inline(item.text, 160)}`)
  }
  const turns = Array.isArray(input.turns) ? input.turns.slice(-8) : []
  if (turns.length > 0) {
    lines.push('', '### What happened')
    for (const turn of turns) {
      const prompt = inline(turn.prompts?.[0] ?? '', 100)
      const outcome = inline(turn.outcome ?? '', 120)
      const marker = turn.end === 'completed' ? '' : ` [${String(turn.end)}]`
      lines.push(`${number(turn.n)}. ${prompt} → ${outcome}${marker} (${formatDuration(turn.ms)}, ${number(turn.tools)} tools, ${number(turn.edits?.length)} files)`)
    }
  }
  const files = Array.isArray(input.files) ? input.files.slice(0, 16) : []
  if (files.length > 0) {
    lines.push('', '### Files touched')
    for (const file of files) {
      const path = displayPath(file.path, cwd)
      const suffix = file.deleted === true ? ' (deleted)' : file.movedTo === null || file.movedTo === undefined ? '' : ` (moved to ${displayPath(file.movedTo, cwd)})`
      lines.push(`- ${escapeInline(path)}${suffix} — ${number(file.edits)} edit${number(file.edits) === 1 ? '' : 's'}`)
    }
    if (input.filesIncomplete === true) lines.push('- bash / external processes / subagent edits are not tracked')
  }
  const failures = Array.isArray(input.failures) ? input.failures.filter((failure) => !failure.resolved).slice(-6) : []
  if (failures.length > 0) {
    lines.push('', '### Failed calls')
    for (const failure of failures) {
      lines.push(`- ${inline(failure.label, 100)} — ${inline(failure.reason, 120)}`)
    }
  }
  lines.push('', '### Resume prompt', 'Continue from this handoff. Re-read the files above before changing them; ask if anything is unclear.')
  return capText(neutralizeTags(lines.join('\n')), maxChars)
}

/** The journal file, with a machine-checkable header used by resume. */
export function journalMarkdown(input, meta = {}) {
  const cwd = meta.cwd ?? ''
  const header = [
    'dsh-session-brief: v2',
    `session: ${meta.sessionId ?? 'unknown'}`,
    `workspace: ${meta.workspaceKey ?? 'unknown'}`,
    `created: ${meta.createdAt ?? 'unknown'}`,
    `updated: ${iso(meta.updatedAt)}`,
    `turns: ${number(input.stats?.turns)}`,
    `title: ${oneLine(input.title ?? '', 120)}`,
  ]
  const lines = [...header, '', `# Session brief — ${inline(input.title, 120) === '—' ? 'untitled session' : inline(input.title, 120)}`, '']
  if (input.goal !== '') lines.push(`**Goal:** ${inline(input.goal, 200)}`, '')
  lines.push(`**Stats:** ${statLine(input.stats)}`, '')
  const open = Array.isArray(input.open) ? input.open : []
  lines.push('## Open items')
  if (open.length === 0) lines.push('- none recorded')
  else for (const item of open) lines.push(`- ${inline(item.text, 160)}`)
  lines.push('', '## What happened')
  const turns = Array.isArray(input.turns) ? input.turns.slice(-30) : []
  if (turns.length === 0) lines.push('- no turns recorded')
  for (const turn of turns) {
    const prompt = inline(turn.prompts?.[0] ?? '', 120)
    const outcome = inline(turn.outcome ?? '', 160)
    const marker = turn.end === 'completed' ? '' : ` [${String(turn.end)}${turn.errorCode === null ? '' : ` ${turn.errorCode}`}]`
    lines.push(`- **${number(turn.n)}** ${prompt} → ${outcome}${marker} · ${formatDuration(turn.ms)} · ${number(turn.tools)} tools`)
  }
  const files = Array.isArray(input.files) ? input.files.slice(0, 40) : []
  lines.push('', '## Files touched')
  if (files.length === 0) lines.push('- none recorded')
  for (const file of files) {
    const path = displayPath(file.path, cwd)
    const suffix = file.deleted === true ? ' (deleted)' : file.movedTo === null || file.movedTo === undefined ? '' : ` (moved to ${displayPath(file.movedTo, cwd)})`
    lines.push(`- \`${escapeInline(path)}\`${suffix} — ${number(file.edits)} edit${number(file.edits) === 1 ? '' : 's'}`)
  }
  if (input.filesIncomplete === true) lines.push('- bash / external processes / subagent edits are not tracked')
  const failures = Array.isArray(input.failures) ? input.failures.filter((failure) => !failure.resolved).slice(-10) : []
  lines.push('', '## Failed calls')
  if (failures.length === 0) lines.push('- none recorded')
  for (const failure of failures) lines.push(`- ${inline(failure.label, 120)} — ${inline(failure.reason, 160)} (${failure.severity ?? 'hard'})`)
  const commands = Array.isArray(input.commands) ? input.commands.slice(-10) : []
  if (commands.length > 0) {
    lines.push('', '## Commands')
    for (const command of commands) lines.push(`- **${number(command.turn)}** \`${escapeInline(command.text)}\`${command.failed ? ' (failed)' : ''}`)
  }
  lines.push('', '## Tokens', `- ${tokenLine(input.stats?.tokens)}`, '')
  lines.push('## Resume')
  for (const line of resumeLines(input, cwd)) lines.push(line)
  return capText(neutralizeTags(lines.join('\n')), meta.maxChars ?? 12000)
}

function resumeLines(input, cwd) {
  const lines = []
  if (input.goal !== '') lines.push(`- Goal: ${inline(input.goal, 180)}`)
  const turns = Array.isArray(input.turns) ? input.turns : []
  const last = turns[turns.length - 1]
  if (last !== undefined && last.outcome !== null && last.outcome !== '') lines.push(`- Last outcome: ${inline(last.outcome, 180)}`)
  const open = Array.isArray(input.open) ? input.open : []
  if (open.length > 0) lines.push(`- Open items: ${open.slice(0, 4).map((item) => inline(item.text, 100)).join('; ')}`)
  const files = Array.isArray(input.files) ? input.files.slice(0, 6) : []
  if (files.length > 0) lines.push(`- Files: ${files.map((file) => escapeInline(displayPath(file.path, cwd))).join(', ')}`)
  lines.push('- Read the full brief only if this task continues that work; otherwise ignore this note.')
  return lines
}

/** The context line injected into a fresh session (plain text, bounded). */
export function resumeText(input, options = {}) {
  const cwd = options.cwd ?? ''
  const maxChars = options.maxChars ?? 1200
  const title = oneLine(input.title ?? '', 100)
  const when = input.updatedAt === undefined ? 'recently' : iso(input.updatedAt)
  const lines = [
    `Workspace journal — previous session${title === '' ? '' : ` "${title}"`} (${when}, ${number(input.stats?.turns)} turns).`,
  ]
  lines.push(...resumeLines(input, cwd))
  if (options.journalPath !== undefined) lines.push(`- Full brief: ${options.journalPath}`)
  return neutralizeTags(capText(lines.join('\n'), maxChars))
}

/** A one-line status used by `/brief` and the panel footer. */
export function statusLine(input) {
  const stats = input?.stats ?? {}
  return `${number(stats.turns)} turns · ${number(stats.files)} files · ${number(stats.failures)} failures · ${formatTokens(stats.tokens?.total)} tokens`
}

export { truncate }
