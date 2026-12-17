/**
 * Resume: decide whether a fresh session should receive the previous journal,
 * dedupe against an already-injected message, and build the context line.
 */
import { latestJournal, resumeFromJournal } from './journal.js'

/** Whether a created agent is a fresh human session the resume may touch. */
export function eligibleForResume(payload, config, runtime = {}) {
  if (config?.enabled === false) return false
  if (runtime.resume === false) return false
  if (config?.resume === false) return false
  if (payload?.source !== 'startup') return false
  const header = payload?.agent?.session?.header
  if (header === undefined || header === null) return false
  if (header.origin === 'subagent' || header.origin === 'side') return false
  if (typeof header.parentSession === 'string' && header.parentSession !== '') return false
  const inherited = payload?.agent?.session?.inheritedEventCount
  if (typeof inherited === 'number' && inherited > 0) return false
  return true
}

/** Whether the session already carries an injected brief (plugin reload, fork). */
export function alreadyInjected(session) {
  try {
    const events = typeof session?.ownEvents === 'function' ? session.ownEvents() : []
    for (const event of events) {
      if (event?.type !== 'user/message') continue
      const kind = event.data?.source?.kind
      if (kind === 'session-brief') return true
    }
  } catch {
    // A foreign Session shape must never block the resume path.
  }
  return false
}

/** Read the newest usable journal for a workspace. */
export async function readResumeJournal(options) {
  return latestJournal({
    mode: options.journalMode ?? 'private',
    cwd: options.cwd,
    home: options.home,
    now: options.now,
    withinDays: options.withinDays ?? 7,
    minTurns: options.minTurns ?? 3,
  })
}

/** Build the plain-text context line for one journal record. */
export function buildResumeText(record, options = {}) {
  return resumeFromJournal(record, {
    maxChars: options.maxChars ?? 1200,
    displayPath: options.displayPath,
  })
}

/**
 * The whole resume path once the Host services are available: read, dedupe,
 * build, and inject one identifiable user-role context message.
 */
export async function resumeAgent(options) {
  const { agent, config, runtime, workingDirectory, createMessage, log, now, home } = options
  const session = agent?.session
  if (session === undefined || session === null) return null
  if (alreadyInjected(session)) return null
  const cwd = typeof workingDirectory?.get === 'function'
    ? workingDirectory.get(session)
    : session.header?.cwd
  if (typeof cwd !== 'string' || cwd === '') return null
  const journalMode = runtime.journalMode ?? config.journalMode ?? 'private'
  const record = await readResumeJournal({
    journalMode,
    cwd,
    withinDays: config.resumeWithinDays,
    minTurns: config.resumeMinTurns,
    now,
    home,
  })
  if (record === null) return null
  const text = buildResumeText(record, {
    maxChars: config.resumeMaxChars,
    displayPath: record.path,
  })
  if (text === '') return null
  try {
    const message = createMessage({
      content: [{ type: 'text', text }],
      source: { kind: 'session-brief' },
    })
    agent.inject(message)
    log?.debug?.('session-brief: resume context injected')
    return text
  } catch (error) {
    log?.warn?.(`session-brief: resume injection failed (${String(error)})`)
    return null
  }
}
