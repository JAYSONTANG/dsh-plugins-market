import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fromRegistryPlugin, loadCatalog, registryToCatalog } from '../lib/host.js'

test('fromRegistryPlugin normalizes registry entries', () => {
  const plugin = fromRegistryPlugin({
    name: 'demo',
    owner: 'someone',
    url: 'https://github.com/someone/demo',
    category: 'ui',
    description: { en: 'English description', zh: '中文描述' },
    stars: 1234,
    added: '2026-08-14',
    install: 'dsh plugin --profile web add github:someone/demo',
    npm: '@someone/demo',
  }, 'zh')

  assert.equal(plugin.name, 'demo')
  assert.equal(plugin.owner, 'someone')
  assert.equal(plugin.description, '中文描述')
  assert.equal(plugin.stars, 1234)
  assert.equal(plugin.npm, '@someone/demo')
})

test('fromRegistryPlugin falls back to zh/en description', () => {
  const zhOnly = fromRegistryPlugin({ name: 'a', owner: 'b', description: { zh: '中文' } }, 'en')
  assert.equal(zhOnly.description, '中文')
  const empty = fromRegistryPlugin({ name: 'a', owner: 'b' }, 'zh')
  assert.equal(empty.description, '')
})

test('registryToCatalog maps all plugins and preserves updated', () => {
  const data = {
    updated: '2026-08-16',
    plugins: [
      { name: 'b', owner: 'x', description: { en: 'B' }, stars: 2 },
      { name: 'a', owner: 'y', description: { en: 'A' }, stars: 10 },
    ],
  }
  const catalog = registryToCatalog(data, 'en')
  assert.equal(catalog.updated, '2026-08-16')
  assert.equal(catalog.plugins.length, 2)
  assert.equal(catalog.plugins[1].name, 'a')
})

test('bundled offline snapshot is present and non-empty', () => {
  const snapshotPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'catalog-snapshot.json')
  const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'))
  assert.ok(Array.isArray(snapshot.plugins))
  assert.ok(snapshot.plugins.length > 0)
})

test('loadCatalog falls back to the bundled snapshot when live fetch fails', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => { throw new Error('offline') }
  try {
    const catalog = await loadCatalog('zh')
    assert.equal(catalog.source, 'snapshot')
    assert.ok(catalog.plugins.length > 0)
  } finally {
    globalThis.fetch = originalFetch
  }
})
