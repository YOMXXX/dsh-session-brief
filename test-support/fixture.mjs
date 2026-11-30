/** Synthetic session events for the fold tests; no real session data is used. */
import { applyBrief, initBrief } from '../src/brief.js'

export const SESSION_ID = 'session-aaaaaaaa-1111-2222-3333-444444444444'

export function header(overrides = {}) {
  return {
    version: 4,
    id: SESSION_ID,
    createdAt: 1_000,
    cwd: '/work/project',
    isSeeded: false,
    ...overrides,
  }
}

export function ev(type, data, seq, time = 1_000 + seq) {
  return { type, seq, time, data }
}

export function user(text, seq, source = { kind: 'user' }) {
  return ev('user/message', { role: 'user', id: `m-${seq}`, content: [{ type: 'text', text }], source }, seq)
}

export function assistant(text, turn, seq, usage = undefined, extra = {}) {
  const content = text === null ? [{ type: 'tool-call', id: 'tc', name: 'bash', arguments: '{}' }] : [{ type: 'text', text }]
  return ev('assistant/message', {
    turn,
    step: 1,
    message: { role: 'assistant', id: `a-${seq}`, content, source: { kind: 'model', provider: 'p', model: 'm' } },
    ...(usage === undefined ? {} : { usage }),
    ...extra,
  }, seq)
}

export function call(name, args, turn, seq, callId = `call-${seq}`) {
  return ev('tool/call', { turn, step: 1, callId, name, arguments: JSON.stringify(args) }, seq)
}

export function result(callId, text, turn, seq, options = {}) {
  return ev('tool/result', {
    turn,
    step: 1,
    message: {
      role: 'tool',
      id: `r-${seq}`,
      toolCallId: callId,
      isError: options.isError === true,
      content: [{ type: 'text', text }],
    },
    ...(options.error === undefined ? {} : { error: options.error }),
    ...(options.meta === undefined ? {} : { meta: options.meta }),
  }, seq)
}

export function fold(events, headerOverrides = {}, inherited = 0) {
  let state = initBrief(header(headerOverrides), inherited)
  for (const event of events) state = applyBrief(state, event)
  return state
}

export function simpleTurn(turn, prompt, outcome, seq, options = {}) {
  return [
    ev('turn/start', { turn }, seq),
    user(prompt, seq + 1),
    assistant(outcome, turn, seq + 2, options.usage),
    ev('turn/end', { turn, reason: { kind: options.end ?? 'completed' } }, seq + 3),
  ]
}
