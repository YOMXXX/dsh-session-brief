/**
 * dsh-session-brief — a zero-LLM session brief for DeepSeek Harness.
 *
 * The Host half folds committed session events into one bounded brief, writes
 * a private journal on completed turns, and injects the previous journal into a
 * fresh session. The browser half renders the brief in the native right sidebar
 * (or as a header chip with a full overlay fallback).
 *
 * @module dsh-session-brief
 */
import Schema from '@deepseek-ai/schemastery'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { applyBrief, createView, freezeAtTurn, initBrief, openItems } from './src/brief.js'
import { journalDir, listJournals, writeJournal } from './src/journal.js'
import { handoffMarkdown, statusLine } from './src/markdown.js'
import { eligibleForResume, resumeAgent } from './src/resume.js'
import { StateSchema, ViewSchema } from './src/schema.js'
import { abbreviateHome, displayPath } from './src/text.js'

/** Cordis plugin identity; also the bundle row id. */
export const name = 'dsh-session-brief'

/** The projection registry, the human-command registry and the live agent table. */
export const inject = ['sessionProjections', 'commands']

/** Projection key the client reads with `useProjection`. */
export const PROJECTION_KEY = 'sessionBrief'

const number = (value, fallback) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)

export const Config = Schema.object({
  enabled: Schema.boolean().default(true)
    .description('Master switch. false disables the journal, the resume injection and the UI data.'),
  journalMode: Schema.string().default('private')
    .description("'private' writes ~/.dsh/session-brief; 'workspace' writes .dsh/journal inside the workspace; 'off' disables writes."),
  journalMinTurns: Schema.natural().min(1).max(50).default(3)
    .description('A session with fewer completed turns keeps no journal file.'),
  resume: Schema.boolean().default(true)
    .description('Inject the previous journal of the same workspace into a fresh session.'),
  resumeWithinDays: Schema.natural().min(1).max(365).default(7)
    .description('Ignore journals older than this many days when resuming.'),
  resumeMinTurns: Schema.natural().min(1).max(50).default(3)
    .description('Ignore journals with fewer turns when resuming.'),
  resumeMaxChars: Schema.natural().min(200).max(4000).default(1200)
    .description('Maximum characters of the injected resume context.'),
  includeCommands: Schema.boolean().default(true)
    .description('Record shell commands in the journal and the handoff.'),
  includeFiles: Schema.boolean().default(true)
    .description('Record file writes in the journal and the handoff.'),
})

function resolveConfig(config) {
  const raw = config ?? {}
  const mode = raw.journalMode
  const journalMode = mode === 'workspace' ? 'workspace' : mode === 'off' || mode === false ? 'off' : 'private'
  return {
    enabled: raw.enabled !== false,
    journalMode,
    journalMinTurns: Math.max(1, Math.trunc(number(raw.journalMinTurns, 3))),
    resume: raw.resume !== false,
    resumeWithinDays: Math.max(1, Math.trunc(number(raw.resumeWithinDays, 7))),
    resumeMinTurns: Math.max(1, Math.trunc(number(raw.resumeMinTurns, 3))),
    resumeMaxChars: Math.max(200, Math.trunc(number(raw.resumeMaxChars, 1200))),
    includeCommands: raw.includeCommands !== false,
    includeFiles: raw.includeFiles !== false,
  }
}

function journalLabel(mode, cwd) {
  if (mode === 'off') return 'off'
  const dir = journalDir(mode, cwd)
  return dir === null ? mode : `${mode} (${abbreviateHome(dir, process.env.HOME ?? '')})`
}

/**
 * Mount the brief.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {ReturnType<typeof resolveConfig>} config
 */
export function apply(ctx, config) {
  const resolved = resolveConfig(config)
  const runtime = { enabled: null, resume: null, journalMode: null }
  const enabled = () => runtime.enabled ?? resolved.enabled
  const resumeOn = () => runtime.resume ?? resolved.resume
  const journalMode = () => runtime.journalMode ?? resolved.journalMode

  const view = createView({ get journalMode() { return journalMode() } })

  const projections = ctx.get('sessionProjections')
  let handlePromise = Promise.resolve(null)
  if (projections === undefined) {
    ctx.logger?.warn?.('session-brief: sessionProjections is missing; the brief is unavailable')
  } else {
    handlePromise = Promise.resolve(projections.register({
      key: PROJECTION_KEY,
      stateSchema: StateSchema,
      stateVersion: 2,
      init: (header, inheritedEventCount) => initBrief(header, inheritedEventCount),
      apply: (state, event) => applyBrief(state, event),
      wire: { viewSchema: ViewSchema, view, summary: false },
    })).catch((error) => {
      ctx.logger?.warn?.(`session-brief: projection registration failed (${String(error)})`)
      return null
    })
  }

  /** Hash of the last journal body per session, so an unchanged brief is not rewritten. */
  const journalHashes = new Map()

  const writeTurnJournal = (session, turn) => {
    if (!enabled() || journalMode() === 'off') return
    if (session?.header === undefined || session.header === null) return
    // Side conversations and subagents are not workspaces to resume later.
    if (session.header.origin === 'subagent' || session.header.origin === 'side') return
    if (typeof session.header.parentSession === 'string' && session.header.parentSession !== '') return
    if (number(session.inheritedEventCount, 0) > 0) return
    if (typeof turn !== 'number' || turn <= 0) return
    queueMicrotask(() => {
      void (async () => {
        try {
          const handle = await handlePromise
          if (handle === null) return
          const state = freezeAtTurn(handle.stateOf(session), turn)
          if (state.turns.length < resolved.journalMinTurns) return
          const workdir = ctx.get('workingDirectory')
          const moved = typeof workdir?.get === 'function' ? workdir.get(session) : undefined
          const cwd = typeof moved === 'string' && moved !== '' ? moved : state.cwd !== '' ? state.cwd : session.header.cwd ?? ''
          if (cwd === '') return
          const result = await writeJournal(state, session.header, {
            mode: journalMode(),
            cwd,
            open: openItems(state),
            previousHash: journalHashes.get(session.id),
            createdAt: session.header.createdAt,
            includeCommands: resolved.includeCommands,
            includeFiles: resolved.includeFiles,
          })
          if (result !== null) journalHashes.set(session.id, result.hash)
        } catch (error) {
          ctx.logger?.warn?.(`session-brief: journal write failed (${String(error)})`)
        }
      })()
    })
  }

  ctx.on('session/event', (session, event) => {
    if (event?.type !== 'turn/end') return
    writeTurnJournal(session, event.data?.turn)
  })

  ctx.on('agent/created', (payload) => {
    if (payload === null || typeof payload !== 'object') return undefined
    const eligible = eligibleForResume(
      payload,
      { enabled: enabled(), resume: resumeOn() },
      { resume: runtime.resume },
    )
    if (!eligible) return undefined
    return resumeAgent({
      agent: payload.agent,
      config: {
        ...resolved,
        journalMode: journalMode(),
        resume: resumeOn(),
      },
      runtime: { journalMode: journalMode() },
      workingDirectory: ctx.get('workingDirectory'),
      createMessage: createUserMessage,
      log: ctx.logger,
    }).catch((error) => {
      ctx.logger?.warn?.(`session-brief: resume failed (${String(error)})`)
      return null
    })
  })

  ctx.inject(['commands'], (scope) => {
    scope.effect(() => scope.commands.register({
      name: 'brief',
      description: 'Show the session brief, copy a handoff, or toggle the journal and resume.',
      input: { hint: '[status|markdown|journal|resume on|off]' },
      handler: (invocation) => runBrief(ctx, invocation, {
        resolved,
        runtime,
        handlePromise,
        enabled,
        resumeOn,
        journalMode,
      }),
    }), 'dsh-session-brief: /brief')
  })
}

async function runBrief(ctx, invocation, options) {
  const { resolved, runtime, handlePromise, enabled, resumeOn, journalMode } = options
  const agent = ctx.get('agents')?.get?.(invocation.agent.id)
  const session = agent?.session
  if (session === undefined || session === null) return { kind: 'error', text: 'session-brief: no live session for this command.' }
  const handle = await handlePromise
  if (handle === null) return { kind: 'error', text: 'session-brief: the projection registry is unavailable in this profile.' }
  let state
  try {
    state = handle.stateOf(session)
  } catch (error) {
    return { kind: 'error', text: `session-brief: the brief is not ready yet (${String(error)}).` }
  }
  const parts = String(invocation.rawInput ?? '').trim().split(/\s+/).filter((part) => part !== '')
  const verb = (parts[0] ?? '').toLowerCase()
  const cwd = state.cwd !== '' ? state.cwd : session.header?.cwd ?? ''
  const open = openItems(state)

  switch (verb) {
    case '':
    case 'status': {
      const lines = [
        `Session brief: ${statusLine(state)}`,
        `Open items: ${open.length} · journal: ${journalLabel(journalMode(), cwd)} · resume: ${resumeOn() ? 'on' : 'off'}`,
        'Copy the handoff from the panel (or run /brief markdown); toggle with /brief journal private|workspace|off and /brief resume on|off.',
      ]
      return { kind: 'success', text: lines.join('\n') }
    }
    case 'markdown':
    case 'handoff': {
      const text = handoffMarkdown({
        title: state.title,
        goal: state.goal,
        stats: state.stats,
        open,
        turns: state.turns,
        files: state.files,
        failures: state.failures,
        cwd,
        subagent: state.subagent,
        fork: state.fork,
        filesIncomplete: true,
      }, { cwd, maxChars: 2400 })
      return { kind: 'success', text }
    }
    case 'journal': {
      const next = (parts[1] ?? '').toLowerCase()
      if (next === 'private' || next === 'workspace' || next === 'off') {
        runtime.journalMode = next
        return { kind: 'success', text: `session-brief: journal mode is now '${next}' (patch config: '${resolved.journalMode}').` }
      }
      const records = await listJournals({ mode: journalMode(), cwd, limit: 10 })
      if (records.length === 0) return { kind: 'success', text: 'session-brief: no journal files for this workspace yet.' }
      const lines = records.map((record) => `${record.name} · ${number(record.meta.turns, 0)} turns · ${record.meta.updatedAt ?? 'unknown'}`)
      return { kind: 'success', text: [`Journal (${journalLabel(journalMode(), cwd)}):`, ...lines].join('\n') }
    }
    case 'resume': {
      const next = (parts[1] ?? '').toLowerCase()
      if (next === 'on' || next === 'off') {
        runtime.resume = next === 'on'
        return { kind: 'success', text: `session-brief: resume is now ${next} (patch config: ${resolved.resume ? 'on' : 'off'}).` }
      }
      return { kind: 'success', text: `session-brief: resume is ${resumeOn() ? 'on' : 'off'}; use /brief resume on|off.` }
    }
    case 'on':
    case 'off': {
      runtime.enabled = verb === 'on'
      return { kind: 'success', text: `session-brief: ${enabled() ? 'enabled' : 'disabled'} for this process.` }
    }
    default:
      return { kind: 'success', text: 'usage: /brief [status|markdown|journal [private|workspace|off]|resume on|off|on|off]' }
  }
}

export { displayPath }
