import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const read = async (path) => readFile(new URL(path, root), 'utf8')

const THEME_TOKENS = new Set([
  '--dsw-alias-bg-base',
  '--dsw-alias-bg-layer-1',
  '--dsw-alias-bg-layer-2',
  '--dsw-alias-bg-overlay',
  '--dsw-alias-border-l1',
  '--dsw-alias-border-l2',
  '--dsw-alias-brand-primary',
  '--dsw-alias-label-primary',
  '--dsw-alias-label-secondary',
  '--dsw-alias-state-error-primary',
  '--dsw-alias-state-idle-primary',
  '--dsw-alias-state-success-primary',
  '--dsw-alias-state-warn-primary',
  '--dsw-specific-sidebar-fill',
])

test('the manifest targets the running DSH release', async () => {
  const manifest = JSON.parse(await read('package.json'))
  assert.equal(manifest.version, '0.4.0')
  assert.equal(manifest.engines.dsh, '^0.3.0-rc.2 || ^0.4.0-rc.1')
  for (const [name, range] of Object.entries(manifest.peerDependencies)) {
    if (name.startsWith('@deepseek-ai/dsh-')) assert.equal(range, '^0.3.0-rc.2 || ^0.4.0-rc.1')
  }
})

test('the client styles only use current theme tokens', async () => {
  const client = await read('client.js')
  const used = new Set([...client.matchAll(/--dsw-alias-[a-z0-9-]+/g)].map((match) => match[0]))
  const unknown = [...used].filter((token) => !THEME_TOKENS.has(token))
  assert.deepEqual(unknown, [])
})

test('the client uses the native right sidebar and no retired sidebar service', async () => {
  const client = await read('client.js')
  assert.doesNotMatch(client, /betterSidebar|better-sidebar/)
  assert.doesNotMatch(client, /sessions\.binding|sessions\.list/)
  assert.match(client, /sidebarRightTabs\.register/)
  assert.match(client, /sidebar\.right\.pane\.tab/)
  assert.match(client, /sidebar\.right\.pane\.tab\.title/)
  assert.match(client, /conversation\.chat\.user\.before/)
  assert.match(client, /side: 'session-brief'|source\.kind === 'session-brief'/)
})
