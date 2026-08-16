// Host half of the dsh plugin market.
//
// Registers one HTTP route (/api/dsh-plugins-market) used by the browser UI.
// It reads the live awesome-dsh-plugin registry JSON (the same source used by
// awesome-dsh-plugin.com / dsh-market), maps entries to compact cards, and
// returns them to the client. If the live registry is unreachable it falls back
// to a short in-memory cache and then to the bundled offline snapshot.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-plugins-market'

/** The Host HTTP service must exist before the route registers. */
export const inject = ['webServer']

/** Canonical live source: the awesome-dsh-plugin site JSON API. */
const REGISTRY_URL = 'https://awesome-dsh-plugin.com/plugins.json'

/** Live fetch timeout: long enough for a slow network, short enough to fail visibly. */
const FETCH_TIMEOUT_MS = 8000

/** Keep no positive TTL: every Settings open attempts a fresh live fetch. The cache is still used as a stale fallback when the live fetch fails. */
const CACHE_TTL_MS = 0

let catalogCache = null

function readBody(req) {
  return new Promise((resolve) => {
    let raw = ''
    req.on('data', (chunk) => { raw += chunk })
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')) } catch { resolve({}) }
    })
    req.on('error', () => resolve({}))
  })
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(obj))
}

function pickLang(lang) {
  return lang === 'en' ? 'en' : 'zh'
}

/** Keep only the fields the market UI needs, and normalize descriptions. */
export function fromRegistryPlugin(plugin, lang) {
  const description = plugin && typeof plugin.description === 'object' ? plugin.description : {}
  const desc = description[lang] || description.zh || description.en || ''
  return {
    name: String(plugin.name || ''),
    owner: String(plugin.owner || ''),
    url: String(plugin.url || ''),
    category: String(plugin.category || 'other'),
    description: desc,
    stars: typeof plugin.stars === 'number' ? plugin.stars : null,
    added: plugin.added || null,
    install: String(plugin.install || ''),
    npm: plugin.npm || null,
  }
}

/** Map a parsed registry document to the compact catalog shape. */
export function registryToCatalog(data, lang) {
  const plugins = Array.isArray(data.plugins)
    ? data.plugins.map((plugin) => fromRegistryPlugin(plugin, lang))
    : []
  return {
    updated: data.updated || null,
    plugins,
  }
}

/**
 * Load the catalog live-first, with cache and offline snapshot fallbacks.
 * @param {string} [lang] - 'zh' or 'en'; defaults to zh.
 * @returns {Promise<{updated: string|null, plugins: object[], source: string}>}
 */
export async function loadCatalog(lang) {
  const locale = pickLang(lang)
  const now = Date.now()
  if (catalogCache && catalogCache.lang === locale && now - catalogCache.at < CACHE_TTL_MS) {
    return { ...catalogCache.data, source: 'cache' }
  }

  try {
    const response = await fetch(REGISTRY_URL, {
      redirect: 'follow',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = await response.json()
    const parsed = registryToCatalog(data, locale)
    if (!Array.isArray(parsed.plugins) || parsed.plugins.length === 0) {
      throw new Error('empty registry')
    }
    catalogCache = { at: now, lang: locale, data: parsed }
    return { ...parsed, source: 'live' }
  } catch (error) {
    // A stale in-memory cache is preferable to a bundled snapshot: it is more
    // recent even if the current fetch failed.
    if (catalogCache && catalogCache.lang === locale) {
      return { ...catalogCache.data, source: 'cache' }
    }
    try {
      const snapshotPath = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'catalog-snapshot.json')
      const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'))
      if (Array.isArray(snapshot.plugins) && snapshot.plugins.length > 0) {
        return { updated: snapshot.updated || null, plugins: snapshot.plugins, source: 'snapshot' }
      }
    } catch {}
    return { updated: null, plugins: [], source: 'none' }
  }
}

/** Route handler: a tiny JSON-RPC style endpoint. */
async function handleRequest(req, res) {
  try {
    const body = await readBody(req)
    const method = String(body.method || '')

    if (method === 'list') {
      const catalog = await loadCatalog(String(body.lang || ''))
      if (catalog.source === 'none') {
        return sendJson(res, 502, {
          ok: false,
          error: 'catalog unavailable: live registry and offline snapshot both failed',
        })
      }
      return sendJson(res, 200, {
        ok: true,
        source: catalog.source,
        updated: catalog.updated,
        plugins: catalog.plugins,
      })
    }

    if (method === 'ping') {
      return sendJson(res, 200, { ok: true })
    }

    return sendJson(res, 404, { ok: false, error: `unknown method: ${method}` })
  } catch (error) {
    return sendJson(res, 500, { ok: false, error: String((error && error.message) || error) })
  }
}

export function apply(ctx) {
  const webServer = ctx.get('webServer')
  if (webServer === undefined) {
    console.error('[dsh-plugins-market] webServer service unavailable; route not registered')
    return
  }
  webServer.register({
    kind: 'exact',
    path: '/api/dsh-plugins-market',
    handler: handleRequest,
  })
}
