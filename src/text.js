/**
 * Text helpers shared by the fold, the markdown builders and the journal.
 *
 * Everything here is pure and bounded: callers pass the largest string they are
 * willing to process and the helpers never walk a megabyte to produce a
 * one-line label.
 */

const ANSI = /\u001b(?:\[[0-?]*[ -/]*[@-~]|\][^\u0007]*(?:\u0007|\u001b\\)|[@-_])/g
const OSC = /\u001b\][^\u0007]*(?:\u0007|\u001b\\)/g

/** Remove terminal escapes; lone carriage returns keep their last frame. */
export function stripAnsi(value) {
  if (typeof value !== 'string') return ''
  return value.replace(OSC, '').replace(ANSI, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
}

/** Collapse every whitespace run into one space. */
export function collapse(value) {
  return value.replace(/[\s\u00a0]+/g, ' ').trim()
}

/** Cut at a code-point boundary and append an ellipsis. */
export function truncate(value, max) {
  if (typeof value !== 'string' || max <= 0) return ''
  let count = 0
  let index = 0
  for (const char of value) {
    if (count >= max) return `${value.slice(0, index)}…`
    if (char === '\n' || char === '\r') {
      count += 1
      index += char.length
      continue
    }
    count += 1
    index += char.length
  }
  return value
}

/** The last `max` characters of a string (bounded, for error tails). */
export function tail(value, max) {
  if (typeof value !== 'string') return ''
  return value.length <= max ? value : value.slice(value.length - max)
}

const SECRETS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[redacted-key]'],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[redacted-jwt]'],
  [/(?<![A-Za-z0-9])(?:sk|rk)-[A-Za-z0-9_-]{12,}/g, '[redacted-key]'],
  [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g, '[redacted-key]'],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, '[redacted-key]'],
  [/(?<![A-Za-z0-9])AKIA[0-9A-Z]{16}(?![A-Za-z0-9])/g, '[redacted-key]'],
  [/\bxox[baprs]-[A-Za-z0-9-]{10,}/g, '[redacted-key]'],
  [/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[redacted-key]'],
  [/(?<![A-Za-z0-9])Bearer\s+[A-Za-z0-9._~+/-]{16,}=*/gi, 'Bearer [redacted]'],
  [/([?&](?:token|access_token|api_key|apikey|signature|sig)=)[^&\s"']+/gi, '$1[redacted]'],
  [/(\bhttps?:\/\/)[^/\s:@]+:[^/\s@]+@/gi, '$1[redacted]@'],
  [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[redacted-email]'],
  [
    /(["']?(?:api[_-]?key|apikey|access[_-]?token|refresh[_-]?token|client[_-]?secret|secret|password|passwd|pwd|token)["']?\s*[:=＝]\s*)(["']?)([^\s"',}]{6,})/gi,
    '$1$2[redacted]',
  ],
  [/((?:密码|密钥|口令|令牌)\s*[:：=＝]\s*)\S{3,}/g, '$1[redacted]'],
]

/** Mask the common secret shapes; safe to run on already-truncated text. */
export function redact(value, enabled = true) {
  if (!enabled || typeof value !== 'string' || value === '') return value
  let out = value
  for (const [pattern, replacement] of SECRETS) out = out.replace(pattern, replacement)
  return out
}

/** A one-line, optionally redacted, bounded label. */
export function oneLine(value, max, options = {}) {
  const bounded = truncate(typeof value === 'string' ? value : '', Math.max(max * 8, 600))
  const clean = collapse(stripAnsi(bounded))
  const masked = options.redact === false ? clean : redact(clean)
  return truncate(masked, max)
}

/** A bounded multi-line body with the same cleaning pipeline. */
export function body(value, max, options = {}) {
  const bounded = truncate(stripAnsi(typeof value === 'string' ? value : ''), Math.max(max * 4, 2000))
  const clean = collapsePerLine(bounded)
  const masked = options.redact === false ? clean : redact(clean)
  return truncate(masked, max)
}

/** Collapse spaces inside each line while keeping the line structure. */
export function collapsePerLine(value) {
  return value
    .split('\n')
    .map((line) => line.replace(/[\t\u00a0 ]+/g, ' ').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** The exit code a shell executor appends to its result text, if any. */
export function exitCodeOf(value) {
  if (typeof value !== 'string' || value === '') return null
  const match = /\[exit code: (\d+)\]\s*$/.exec(tail(value, 512))
  if (match === null) return null
  const code = Number(match[1])
  return Number.isFinite(code) ? code : null
}

/** Neutralize closing tags so journal text cannot escape a context wrapper. */
export function neutralizeTags(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/<\//g, '<\u200b/')
}

/** Escape inline markdown that came from a command or a user prompt. */
export function escapeInline(value) {
  return String(value ?? '').replace(/[`|]/g, (match) => `\\${match}`)
}

/** Replace the home prefix with `~` for display. */
export function abbreviateHome(path, home) {
  if (typeof path !== 'string' || path === '') return ''
  if (typeof home === 'string' && home !== '' && path.startsWith(home)) {
    const rest = path.slice(home.length)
    return rest === '' ? '~' : `~${rest}`
  }
  return path
}

/**
 * Normalize one model-supplied path against the directory it was used from.
 * Absolute paths stay absolute; `~` expands; Windows drives keep their shape.
 */
export function normalizePath(value, cwd) {
  if (typeof value !== 'string' || value.trim() === '') return null
  let path = value.trim().replace(/^['"]|['"]$/g, '')
  if (path === '') return null
  if (path === '~' || path.startsWith('~/') || path.startsWith('~\\')) {
    const home = homeDirectory()
    path = home === null ? path : `${home}${path.slice(1)}`
  }
  const cwdValue = typeof cwd === 'string' ? cwd : ''
  const windows = /^[A-Za-z]:[\\/]/.test(path) || /^\\\\/.test(path)
    || /^[A-Za-z]:[\\/]/.test(cwdValue) || /^\\\\/.test(cwdValue)
  const separator = windows ? '\\' : '/'
  const absolute = windows ? /^[A-Za-z]:[\\/]|^\\\\/.test(path) : path.startsWith('/')
  if (!absolute) {
    if (typeof cwd !== 'string' || cwd === '') return path
    path = `${cwd.replace(/[\\/]+$/, '')}${separator}${path}`
  }
  const parts = path.split(/[\\/]+/)
  const stack = []
  for (const part of parts) {
    if (part === '' || part === '.') continue
    if (part === '..') {
      if (stack.length > 0 && stack[stack.length - 1] !== '..') stack.pop()
      else stack.push(part)
      continue
    }
    stack.push(part)
  }
  if (windows) {
    const drive = stack.shift() ?? ''
    return `${drive}\\${stack.join('\\')}`
  }
  return `/${stack.join('/')}`
}

/** Best-effort home directory without importing node: os (kept for tests). */
function homeDirectory() {
  const value = process.env.HOME ?? process.env.USERPROFILE
  return typeof value === 'string' && value !== '' ? value : null
}

/** Render a path relative to the workspace for display. */
export function displayPath(value, cwd) {
  if (typeof value !== 'string' || value === '') return ''
  const home = homeDirectory()
  if (typeof cwd === 'string' && cwd !== '') {
    const base = cwd.replace(/[\\/]+$/, '')
    if (value === base) return '.'
    if (value.startsWith(`${base}/`) || value.startsWith(`${base}\\`)) return value.slice(base.length + 1)
  }
  return home === null ? value : abbreviateHome(value, home)
}

/** Whether a path string is absolute in either POSIX or Windows form. */
export function isAbsolutePath(value) {
  return typeof value === 'string' && (/^[A-Za-z]:[\\/]|^\\\\|^\//.test(value))
}
