// Refreshes data/catalog-snapshot.json from the live awesome-dsh-plugin
// registry. Run: npm run snapshot
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadCatalog } from '../lib/host.js'

const catalog = await loadCatalog('zh')
if (catalog.source !== 'live' || catalog.plugins.length === 0) {
  console.error('snapshot failed: live catalog is unavailable')
  process.exit(1)
}
const outputPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'catalog-snapshot.json')
mkdirSync(dirname(outputPath), { recursive: true })
const snapshot = {
  updated: catalog.updated || new Date().toISOString().slice(0, 10),
  source: 'live',
  plugins: catalog.plugins,
}
writeFileSync(outputPath, JSON.stringify(snapshot, null, 2) + '\n')
console.log(`snapshot: ${catalog.plugins.length} plugins -> ${outputPath}`)
