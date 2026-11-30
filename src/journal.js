/**
 * Journal files: deterministic names, private-by-default location, atomic
 * replacement and a reader that only accepts files this plugin wrote.
 */
import { createHash } from 'node:crypto'
import { chmod, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { journalMarkdown } from './markdown.js'

const FORMAT = 'dsh-session-brief: v2'
const MAX_READ = 20000

/** Short, stable hash of a workspace path. */
export function workspaceKey(cwd) {
  if (typeof cwd !== 'string' || cwd === '') return null
  return createHash('sha256').update(cwd.replace(/[\\/]+$/, '')).digest('hex').slice(0, 12)
}

/** The UUID part of a session id, safe for a file name. */
export function sid12(sessionId) {
  if (typeof sessionId !== 'string' || sessionId === '') return 'unknown-session'
  const uuid = sessionId.replace(/^session-/, '')
  return uuid.replace(/[^A-Za-z0-9-]/g, '').slice(0, 12) || 'unknown-session'
}

/** UTC date part used in the file name. */
export function dateKey(ms) {
  const value = typeof ms === 'number' && Number.isFinite(ms) && ms > 0 ? ms : Date.now()
  return new Date(value).toISOString().slice(0, 10)
}

/** Resolve the journal directory for the configured mode. */
export function journalDir(mode, cwd, home = homedir()) {
  if (mode === 'workspace') {
    if (typeof cwd !== 'string' || cwd === '') return null
    return join(cwd.replace(/[\\/]+$/, ''), '.dsh', 'journal')
  }
  if (mode === 'private' || mode === true) {
    const key = workspaceKey(cwd)
    if (key === null) return null
    return join(home, '.dsh', 'session-brief', key)
  }
  return null
}

/** The file name for one session. */
export function journalName(state, header) {
  const created = typeof header?.createdAt === 'number' ? header.createdAt : state?.startedAt
  return `${dateKey(created)}-${sid12(header?.id)}.md`
}

/** Build the journal body from a full fold state. */
export function journalContent(state, header, options = {}) {
  const cwd = options.cwd ?? state.cwd
  return journalMarkdown({
    title: state.title,
    goal: state.goal,
    stats: state.stats,
    open: options.open ?? [],
    turns: state.turns,
    files: options.includeFiles === false ? [] : state.files,
    failures: state.failures,
    commands: options.includeCommands === false ? [] : state.commands,
    cwd,
    subagent: state.subagent,
    fork: state.fork,
    filesIncomplete: true,
  }, {
    sessionId: header?.id,
    workspaceKey: workspaceKey(cwd),
    createdAt: options.createdAt ?? header?.createdAt,
    updatedAt: state.updatedAt,
    cwd,
    maxChars: options.maxChars ?? 12000,
  })
}

/** Content hash used to skip identical rewrites. */
export function hashContent(value) {
  return createHash('sha256').update(value).digest('hex')
}

/**
 * Write one journal file atomically. Returns `{ path, hash, skipped }` or null
 * when the mode/paths make a write impossible.
 */
export async function writeJournal(state, header, options = {}, io = {}) {
  const mode = options.mode ?? 'private'
  const cwd = options.cwd ?? state.cwd
  const home = options.home ?? homedir()
  const dir = journalDir(mode, cwd, home)
  if (dir === null) return null
  const content = journalContent(state, header, {
    cwd,
    open: options.open,
    createdAt: options.createdAt,
    maxChars: options.maxChars,
  })
  const hash = hashContent(content)
  if (options.previousHash === hash) return { path: join(dir, journalName(state, header)), hash, skipped: true }
  const mkdirImpl = io.mkdir ?? mkdir
  const writeImpl = io.writeFile ?? writeFile
  const renameImpl = io.rename ?? rename
  const chmodImpl = io.chmod ?? chmod
  const rmImpl = io.rm ?? rm
  await mkdirImpl(dir, { recursive: true, mode: 0o700 }).catch(() => {})
  await chmodImpl(dir, 0o700).catch(() => {})
  const target = join(dir, journalName(state, header))
  const temp = join(dir, `.${journalName(state, header)}.${process.pid}.tmp`)
  try {
    await writeImpl(temp, content, { mode: 0o600 })
    await renameImpl(temp, target).catch(async (error) => {
      if (error?.code === 'EEXIST' || error?.code === 'EPERM' || error?.code === 'EACCES') {
        await rmImpl(target, { force: true })
        await renameImpl(temp, target)
        return
      }
      throw error
    })
  } finally {
    await rmImpl(temp, { force: true }).catch(() => {})
  }
  if (mode === 'workspace') {
    await ensureWorkspaceIgnore(join(cwd.replace(/[\\/]+$/, ''), '.dsh'), io).catch(() => {})
  }
  return { path: target, hash, skipped: false }
}

async function ensureWorkspaceIgnore(dir, io) {
  const mkdirImpl = io.mkdir ?? mkdir
  const writeImpl = io.writeFile ?? writeFile
  await mkdirImpl(dir, { recursive: true, mode: 0o700 }).catch(() => {})
  const ignore = join(dir, '.gitignore')
  await writeImpl(ignore, 'journal/\n', { flag: 'wx', mode: 0o600 }).catch(() => {})
}

/** Parse the machine-checkable journal header. */
export function parseJournalHeader(text) {
  const lines = String(text ?? '').slice(0, 2000).split('\n')
  const meta = { format: null, sessionId: null, workspaceKey: null, createdAt: null, updatedAt: null, turns: 0, title: '' }
  for (const line of lines) {
    const match = /^([a-zA-Z][a-zA-Z0-9-]*):\s?(.*)$/.exec(line)
    if (match === null) {
      if (line.trim() === '') continue
      break
    }
    const key = match[1]
    const value = match[2]
    if (key === 'dsh-session-brief') meta.format = value.trim()
    else if (key === 'session') meta.sessionId = value.trim()
    else if (key === 'workspace') meta.workspaceKey = value.trim()
    else if (key === 'created') meta.createdAt = value.trim()
    else if (key === 'updated') meta.updatedAt = value.trim()
    else if (key === 'turns') meta.turns = Number(value)
    else if (key === 'title') meta.title = value.trim()
  }
  return meta
}

/** Extract the `## Resume` section of a journal body. */
export function resumeSection(text) {
  const body = String(text ?? '')
  const index = body.indexOf('\n## Resume')
  if (index < 0) return ''
  return body.slice(index + '\n## Resume'.length).trim()
}

/**
 * Find the newest usable journal for a workspace. Files are validated by their
 * header: format, workspace key, session id shape and a sane timestamp.
 */
export async function latestJournal(options = {}, io = {}) {
  const mode = options.mode ?? 'private'
  const cwd = options.cwd
  const home = options.home ?? homedir()
  const now = typeof options.now === 'number' ? options.now : Date.now()
  const withinDays = options.withinDays ?? 7
  const minTurns = options.minTurns ?? 3
  const dir = journalDir(mode, cwd, home)
  if (dir === null) return null
  const readdirImpl = io.readdir ?? readdir
  const statImpl = io.stat ?? stat
  const readFileImpl = io.readFile ?? readFile
  let names = []
  try {
    names = await readdirImpl(dir)
  } catch {
    return null
  }
  const files = []
  for (const name of names) {
    if (!name.endsWith('.md') || name.startsWith('.')) continue
    const path = join(dir, name)
    let info
    try {
      info = await statImpl(path)
    } catch {
      continue
    }
    if (!info.isFile()) continue
    if (info.mtimeMs > now + 5 * 60 * 1000) continue
    if (now - info.mtimeMs > withinDays * 24 * 60 * 60 * 1000) continue
    let text
    try {
      text = await readFileImpl(path, 'utf8')
    } catch {
      continue
    }
    const meta = parseJournalHeader(text.slice(0, MAX_READ))
    if (meta.format !== FORMAT.slice(FORMAT.indexOf(':') + 2)) continue
    if (meta.workspaceKey !== workspaceKey(cwd)) continue
    if (typeof meta.sessionId !== 'string' || !/^session-[A-Za-z0-9-]+$/.test(meta.sessionId)) continue
    if (!Number.isFinite(meta.turns) || meta.turns < minTurns) continue
    files.push({ path, name, mtimeMs: info.mtimeMs, meta, text })
  }
  files.sort((left, right) => right.mtimeMs - left.mtimeMs || left.name.localeCompare(right.name))
  return files[0] ?? null
}

/** List the newest journal records for the `/brief journal` command. */
export async function listJournals(options = {}, io = {}) {
  const mode = options.mode ?? 'private'
  const cwd = options.cwd
  const home = options.home ?? homedir()
  const dir = journalDir(mode, cwd, home)
  if (dir === null) return []
  const readdirImpl = io.readdir ?? readdir
  const statImpl = io.stat ?? stat
  const readFileImpl = io.readFile ?? readFile
  let names = []
  try {
    names = await readdirImpl(dir)
  } catch {
    return []
  }
  const out = []
  for (const name of names) {
    if (!name.endsWith('.md') || name.startsWith('.')) continue
    const path = join(dir, name)
    try {
      const info = await statImpl(path)
      if (!info.isFile()) continue
      const text = await readFileImpl(path, 'utf8')
      const meta = parseJournalHeader(text.slice(0, MAX_READ))
      if (meta.format !== 'v2') continue
      out.push({ path, name, mtimeMs: info.mtimeMs, meta })
    } catch {
      continue
    }
  }
  out.sort((left, right) => right.mtimeMs - left.mtimeMs)
  return out.slice(0, options.limit ?? 10)
}

/** Render the resume context line from a journal record. */
export function resumeFromJournal(record, options = {}) {
  if (record === null) return ''
  const maxChars = options.maxChars ?? 1200
  const display = options.displayPath ?? record.path
  const title = record.meta.title === '' ? '' : ` "${record.meta.title}"`
  const updated = record.meta.updatedAt ?? 'recently'
  const lines = [`Workspace journal — previous session${title} (${updated}, ${record.meta.turns} turns).`]
  const section = resumeSection(record.text)
  if (section !== '') lines.push(...section.split('\n'))
  lines.push(`- Full brief: ${display}`)
  const text = lines.join('\n')
  if (text.length <= maxChars) return text
  const cut = text.lastIndexOf('\n', maxChars)
  return `${text.slice(0, cut > 0 ? cut : maxChars)}\n…(truncated)`
}

export { FORMAT }
