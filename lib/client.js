// Browser half of the dsh plugin market.
//
// Loaded through the DSH web plugin loader. It registers a new
// "Plugin Market" tab in Settings → Plugins, fetches the live catalog through
// the Host route, and renders every plugin from awesome-dsh-plugin ranked by
// GitHub stars.

window.__ModuleLoader__.load({ id: 'dsh-plugins-market', factory: (require) => {
  const module = { exports: {} }
  const exports = module.exports

  const React = require('react')
  const { useState, useEffect, useMemo } = React
  const h = React.createElement

  const API_TIMEOUT_MS = 30000

  function api(method, params) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS)
    return fetch('/api/dsh-plugins-market', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ method }, params || {})),
      signal: controller.signal,
    }).then((response) => {
      clearTimeout(timer)
      return response.json()
    }).catch((error) => {
      clearTimeout(timer)
      throw error
    })
  }

  let LOCALE = 'en'
  try {
    const locale = String(navigator.language || navigator.userLanguage || '')
    if (locale.toLowerCase().startsWith('zh')) LOCALE = 'zh'
  } catch (error) {}

  const STR = {
    zh: {
      loading: '正在加载插件市场…',
      error: '插件市场加载失败',
      retry: '重试',
      search: '搜索插件…',
      sort: '排序',
      sortStars: 'Star 从高到低',
      sortName: '名称 A-Z',
      sortNew: '最新收录',
      count: '共 {count} 个插件',
      source: '数据来源：awesome-dsh-plugin · {source}',
      sourceLive: '实时',
      sourceCache: '缓存',
      sourceSnapshot: '离线快照',
      stars: '★ {stars}',
      noStars: '暂无 Star',
      category: '{category}',
      openGitHub: '在 GitHub 打开',
      copyCommand: '复制安装命令',
      copied: '已复制',
      installCommand: '安装命令',
      noMatch: '没有匹配的插件',
      updated: '更新于 {date}',
      rank: '#{rank}',
    },
    en: {
      loading: 'Loading plugin market…',
      error: 'Failed to load plugin market',
      retry: 'Retry',
      search: 'Search plugins…',
      sort: 'Sort',
      sortStars: 'Stars: high to low',
      sortName: 'Name A-Z',
      sortNew: 'Recently added',
      count: '{count} plugins',
      source: 'Source: awesome-dsh-plugin · {source}',
      sourceLive: 'live',
      sourceCache: 'cache',
      sourceSnapshot: 'offline snapshot',
      stars: '★ {stars}',
      noStars: 'No stars',
      category: '{category}',
      openGitHub: 'Open on GitHub',
      copyCommand: 'Copy install command',
      copied: 'Copied',
      installCommand: 'Install command',
      noMatch: 'No matching plugins',
      updated: 'Updated {date}',
      rank: '#{rank}',
    },
  }

  function t(key, params) {
    const table = LOCALE === 'zh' ? STR.zh : STR.en
    const template = table[key] || STR.zh[key] || String(key)
    return String(template).replace(/\{(\w+)\}/g, (_, name) => String(params && params[name] !== undefined ? params[name] : ''))
  }

  function formatStars(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null
    if (value >= 1000) {
      const rounded = (value / 1000).toFixed(value >= 10000 ? 0 : 1)
      return rounded.replace(/\.0$/, '') + 'k'
    }
    return String(value)
  }

  function sourceLabel(source) {
    if (source === 'live') return t('sourceLive')
    if (source === 'cache') return t('sourceCache')
    if (source === 'snapshot') return t('sourceSnapshot')
    return String(source || '')
  }

  function repoName(plugin) {
    return plugin.owner ? `${plugin.owner}/${plugin.name}` : plugin.name
  }

  function matches(plugin, query) {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return [
      plugin.name,
      plugin.owner,
      plugin.url,
      plugin.description,
      plugin.category,
      plugin.install,
    ].filter(Boolean).some((value) => String(value).toLowerCase().includes(q))
  }

  function sortPlugins(plugins, sort) {
    const copy = plugins.slice()
    if (sort === 'stars') {
      copy.sort((a, b) => {
        const sa = typeof a.stars === 'number' ? a.stars : -1
        const sb = typeof b.stars === 'number' ? b.stars : -1
        return sb - sa
      })
    } else if (sort === 'name') {
      copy.sort((a, b) => repoName(a).localeCompare(repoName(b)))
    } else if (sort === 'new') {
      copy.sort((a, b) => String(b.added || '').localeCompare(String(a.added || '')))
    }
    return copy
  }

  const MARKET_CSS = `
.mkts-market{font-size:14px;line-height:1.6;color:var(--dsw-alias-label-primary);max-width:64rem;width:100%}
.mkts-toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px}
.mkts-search{flex:1 1 220px;min-width:0;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:7px 12px}
.mkts-search::placeholder{color:var(--dsw-alias-label-tertiary)}
.mkts-select{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;padding:7px 10px}
.mkts-meta{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:baseline;margin-bottom:8px;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.mkts-source{margin-left:auto}
.mkts-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px;margin:0;padding:0;list-style:none}
.mkts-card{min-width:0;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-3);padding:14px 16px;display:flex;flex-direction:column;gap:8px}
.mkts-card-head{display:flex;align-items:flex-start;gap:10px}
.mkts-rank{font-variant-numeric:tabular-nums;font-size:12px;color:var(--dsw-alias-label-tertiary);min-width:2.2em}
.mkts-title{font-weight:600;font-size:14px;line-height:1.3;overflow-wrap:anywhere}
.mkts-title a{color:inherit;text-decoration:none}
.mkts-title a:hover{text-decoration:underline}
.mkts-stars{flex-shrink:0;font-size:12px;color:var(--dsw-static-deepseek-500);white-space:nowrap;margin-left:auto}
.mkts-category{display:inline-block;font-size:11px;line-height:1;padding:4px 8px;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}
.mkts-desc{font-size:13px;color:var(--dsw-alias-label-secondary);margin:0;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.mkts-cmd{display:flex;align-items:center;gap:8px;margin-top:auto}
.mkts-cmd code{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-family:ui-monospace,"SF Mono","Cascadia Code",Menlo,monospace;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:7px 10px;color:var(--dsw-alias-label-primary)}
.mkts-btn{flex-shrink:0;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;padding:6px 10px;cursor:pointer}
.mkts-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}
.mkts-btn:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.mkts-status{color:var(--dsw-alias-label-tertiary);font-size:13px}
.mkts-error{display:flex;align-items:center;gap:10px;color:var(--dsw-alias-state-error-primary);font-size:13px}
.mkts-error button{border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;padding:4px 10px;cursor:pointer}
`

  function MarketPanel() {
    const [state, setState] = useState({ status: 'loading' })
    const [request, setRequest] = useState(0)
    const [query, setQuery] = useState('')
    const [sort, setSort] = useState('stars')
    const [copied, setCopied] = useState(null)

    useEffect(() => {
      let current = true
      setState((previous) => previous.status === 'ready' ? { status: 'ready', ...previous } : { status: 'loading' })
      api('list', { lang: LOCALE }).then((payload) => {
        if (!current) return
        if (!payload || payload.ok !== true) throw new Error((payload && payload.error) || 'list failed')
        setState({ status: 'ready', plugins: payload.plugins || [], source: payload.source || 'live', updated: payload.updated || null })
      }).catch((error) => {
        if (current) setState({ status: 'error', message: String((error && error.message) || error) })
      })
      return () => { current = false }
    }, [request])

    const visible = useMemo(() => {
      if (state.status !== 'ready') return []
      const filtered = state.plugins.filter((plugin) => matches(plugin, query))
      return sortPlugins(filtered, sort)
    }, [state, query, sort])

    function retry() {
      setRequest((value) => value + 1)
    }

    function copyInstall(plugin) {
      const command = plugin.install || ''
      if (!command) return
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(command).then(() => {
          setCopied(plugin.url)
          setTimeout(() => setCopied((current) => current === plugin.url ? null : current), 1500)
        }).catch(() => {})
      }
    }

    return h('div', { className: 'mkts-market' },
      state.status === 'loading' ? h('p', { className: 'mkts-status' }, t('loading')) : null,
      state.status === 'error' ? h('div', { className: 'mkts-error', role: 'alert' },
        h('span', null, `${t('error')}: ${state.message}`),
        h('button', { type: 'button', onClick: retry }, t('retry')),
      ) : null,
      state.status === 'ready' ? h(ReadyPanel, {
        plugins: visible,
        total: state.plugins.length,
        query,
        onQuery: setQuery,
        sort,
        onSort: setSort,
        source: state.source,
        updated: state.updated,
        copied,
        onCopy: copyInstall,
      }) : null,
    )
  }

  function ReadyPanel(props) {
    return h('div', null,
      h('div', { className: 'mkts-toolbar' },
        h('input', {
          className: 'mkts-search',
          type: 'search',
          value: props.query,
          placeholder: t('search'),
          'aria-label': t('search'),
          onChange: (event) => props.onQuery(event.currentTarget.value),
        }),
        h('label', { className: 'mkts-select-wrap' },
          h('span', { className: 'mkts-sort-label' }, t('sort')),
          h('select', {
            className: 'mkts-select',
            value: props.sort,
            onChange: (event) => props.onSort(event.currentTarget.value),
          },
            h('option', { value: 'stars' }, t('sortStars')),
            h('option', { value: 'name' }, t('sortName')),
            h('option', { value: 'new' }, t('sortNew')),
          ),
        ),
      ),
      h('div', { className: 'mkts-meta' },
        h('span', null, t('count', { count: props.plugins.length })),
        props.updated ? h('span', null, t('updated', { date: props.updated })) : null,
        h('span', { className: 'mkts-source' }, t('source', { source: sourceLabel(props.source) })),
      ),
      props.plugins.length === 0
        ? h('p', { className: 'mkts-status' }, t('noMatch'))
        : h('ul', { className: 'mkts-list' },
            props.plugins.map((plugin, index) => h(PluginCard, {
              key: plugin.url || `${plugin.owner}/${plugin.name}`,
              plugin,
              rank: index + 1,
              copied: props.copied === plugin.url,
              onCopy: () => props.onCopy(plugin),
            })),
          ),
    )
  }

  function PluginCard(props) {
    const plugin = props.plugin
    const stars = formatStars(plugin.stars)
    const name = repoName(plugin)
    const category = plugin.category || 'other'
    return h('li', { className: 'mkts-card' },
      h('div', { className: 'mkts-card-head' },
        h('span', { className: 'mkts-rank' }, t('rank', { rank: props.rank })),
        h('div', { className: 'mkts-title' },
          h('a', { href: plugin.url, target: '_blank', rel: 'noreferrer noopener' }, name),
        ),
        h('span', { className: 'mkts-stars', title: typeof plugin.stars === 'number' ? String(plugin.stars) : '' },
          stars ? t('stars', { stars }) : t('noStars'),
        ),
      ),
      h('div', null,
        h('span', { className: 'mkts-category' }, t('category', { category })),
      ),
      plugin.description ? h('p', { className: 'mkts-desc' }, plugin.description) : null,
      plugin.install ? h('div', { className: 'mkts-cmd' },
        h('code', { title: plugin.install }, plugin.install),
        h('button', { className: 'mkts-btn', type: 'button', onClick: props.onCopy }, props.copied ? t('copied') : t('copyCommand')),
      ) : null,
      h('div', { className: 'mkts-cmd' },
        h('a', { className: 'mkts-btn', href: plugin.url, target: '_blank', rel: 'noreferrer noopener' }, t('openGitHub')),
      ),
    )
  }

  const inject = ['slots']

  function apply(ctx) {
    const slots = ctx.get('slots')
    if (slots === undefined) return
    ctx.effect(() => {
      const id = 'dsh-plugins-market-style'
      if (!document.getElementById(id)) {
        const style = document.createElement('style')
        style.id = id
        style.textContent = MARKET_CSS
        document.head.appendChild(style)
      }
      return () => {
        const element = document.getElementById(id)
        if (element) element.remove()
      }
    }, 'dsh-plugins-market-style')

    slots.inject('settings.plugins.tab', () => slots.register(
      {
        name: 'settings.plugins.tab',
        id: 'market',
        order: 5,
        label: () => (LOCALE === 'zh' ? '插件市场' : 'Plugin Market'),
      },
      MarketPanel,
    ))
  }

  module.exports = { inject, apply }
  return module.exports
} })
