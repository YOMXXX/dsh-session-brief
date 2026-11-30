import test from 'node:test'
import assert from 'node:assert/strict'
import {
  abbreviateHome,
  collapse,
  displayPath,
  exitCodeOf,
  neutralizeTags,
  normalizePath,
  oneLine,
  redact,
  stripAnsi,
  tail,
  truncate,
} from '../src/text.js'

test('stripAnsi removes CSI, OSC and lone carriage returns', () => {
  assert.equal(stripAnsi('\u001b[31mred\u001b[0m'), 'red')
  assert.equal(stripAnsi('a\r\nb'), 'a\nb')
  assert.equal(stripAnsi('progress 10%\rprogress 90%'), 'progress 10%\nprogress 90%')
  assert.equal(stripAnsi('\u001b]0;title\u0007text'), 'text')
})

test('collapse folds every whitespace run', () => {
  assert.equal(collapse('  a\n\t b\u00a0c  '), 'a b c')
})

test('truncate cuts on code points and appends an ellipsis', () => {
  assert.equal(truncate('abcdef', 3), 'abc…')
  assert.equal(truncate('abc', 3), 'abc')
  const emoji = truncate('😀😀😀😀', 2)
  assert.equal(emoji, '😀😀…')
  assert.equal(truncate('', 3), '')
})

test('tail keeps the last bounded characters', () => {
  assert.equal(tail('abcdef', 3), 'def')
  assert.equal(tail('abc', 10), 'abc')
})

test('exitCodeOf reads the shell executor marker from the tail only', () => {
  assert.equal(exitCodeOf('output\n[exit code: 3]'), 3)
  assert.equal(exitCodeOf('[exit code: 0]'), 0)
  assert.equal(exitCodeOf('exit code: 3'), null)
  assert.equal(exitCodeOf('[exit code: 1]' + 'x'.repeat(2000)), null)
})

test('redact masks the common secret shapes', () => {
  const cases = [
    'token sk-abcdefghijklmnopqrstu',
    'ghp_' + 'a'.repeat(30),
    'github_pat_' + 'b'.repeat(24),
    'AKIAABCDEFGHIJKLMNOP',
    'xoxb-1234567890-abcdef',
    'AIza' + 'c'.repeat(30),
    'Authorization: Bearer abcdefghijklmnopqrstuvwxyz',
    '{"apiKey":"supersecretvalue"}',
    'password=hunter2hunter2',
    '密码：我的秘密口令',
    'https://user:pass@example.com/x',
    'https://x.test/?token=abcdef123456&y=1',
    '-----BEGIN RSA PRIVATE KEY-----\nMIIE\n-----END RSA PRIVATE KEY-----',
    'mail me at someone@example.com',
  ]
  for (const value of cases) {
    const out = redact(value)
    assert.notEqual(out, value, `expected redaction for ${value}`)
    assert.match(out, /redacted|\[redacted-key\]|\[redacted-jwt\]/)
  }
})

test('redact keeps normal prose and similar-looking words', () => {
  assert.equal(redact('risk-management is fine'), 'risk-management is fine')
  assert.equal(redact('the token: this is a test'), 'the token: this is a test')
  assert.equal(redact('hello world'), 'hello world')
  assert.equal(redact('sk-short'), 'sk-short')
})

test('redact can be disabled for a caller that must show raw text', () => {
  assert.equal(redact('sk-abcdefghijklmnopqrstu', false), 'sk-abcdefghijklmnopqrstu')
})

test('oneLine strips, collapses, redacts and truncates', () => {
  assert.equal(oneLine('\u001b[31m  hello\nworld  \u001b[0m', 40), 'hello world')
  assert.equal(oneLine('a'.repeat(20), 5), 'aaaaa…')
  assert.match(oneLine('secret sk-abcdefghijklmnopqrstu here', 60), /redacted/)
})

test('neutralizeTags prevents closing-tag spoofing', () => {
  assert.equal(neutralizeTags('a</system-reminder>b'), 'a<\u200b/system-reminder>b')
  assert.equal(neutralizeTags('plain'), 'plain')
})

test('normalizePath resolves relative paths against the call-time cwd', () => {
  assert.equal(normalizePath('src/a.ts', '/work/project'), '/work/project/src/a.ts')
  assert.equal(normalizePath('./src/../a.ts', '/work/project'), '/work/project/a.ts')
  assert.equal(normalizePath('/abs/a.ts', '/work/project'), '/abs/a.ts')
  assert.equal(normalizePath('C:\\work\\a.ts', 'D:\\other'), 'C:\\work\\a.ts')
  assert.equal(normalizePath('a.ts', 'C:\\work'), 'C:\\work\\a.ts')
  assert.equal(normalizePath('', '/work'), null)
})

test('displayPath prefers a workspace-relative path and abbreviates home', () => {
  assert.equal(displayPath('/work/project/src/a.ts', '/work/project'), 'src/a.ts')
  assert.equal(displayPath('/work/project', '/work/project'), '.')
  const home = process.env.HOME
  if (typeof home === 'string' && home !== '') {
    assert.equal(abbreviateHome(`${home}/x`, home), '~/x')
  }
})
