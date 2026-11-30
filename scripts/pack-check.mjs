#!/usr/bin/env node
/**
 * `npm pack --dry-run` alone always exits 0, so it cannot catch a bad `files`
 * whitelist. This asserts the exact runtime surface a published tarball needs
 * and that release-process documents never leak into it.
 */
import { execFileSync } from 'node:child_process'

const NPM = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const REQUIRED = [
  'package.json',
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'icon.svg',
  'locale/en.json',
  'locale/zh.json',
  'src/brief.js',
  'src/events.js',
  'src/journal.js',
  'src/markdown.js',
  'src/resume.js',
  'src/schema.js',
  'src/text.js',
  'README.md',
  'README.zh.md',
  'CHANGELOG.md',
  'LICENSE',
  'docs/DETAIL.md',
  'docs/DETAIL.zh.md',
  'docs/BETTER-SIDEBAR.md',
  'docs/preview.svg',
]
const FORBIDDEN_PREFIXES = ['test/', 'test-support/', '.github/', 'scripts/']
const FORBIDDEN_FILES = ['docs/pr-body.md', 'docs/RELEASE.md', 'docs/awesome-entry.yml']

let info
try {
  const raw = execFileSync(NPM, ['pack', '--dry-run', '--json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  ;[info] = JSON.parse(raw)
} catch (error) {
  console.error(`pack:check failed to run npm pack: ${error.message}`)
  process.exit(1)
}

const files = new Set((info.files ?? []).map((file) => file.path))
const missing = REQUIRED.filter((path) => !files.has(path))
const leaked = [...files].filter((path) => FORBIDDEN_PREFIXES.some((prefix) => path.startsWith(prefix)) || FORBIDDEN_FILES.includes(path))

if (missing.length > 0 || leaked.length > 0) {
  if (missing.length > 0) console.error(`pack:check missing files:\n  ${missing.join('\n  ')}`)
  if (leaked.length > 0) console.error(`pack:check unexpected files:\n  ${leaked.join('\n  ')}`)
  process.exit(1)
}

console.log(`pack:check OK — ${files.size} files, ${(info.size / 1024).toFixed(1)} kB tarball`)
