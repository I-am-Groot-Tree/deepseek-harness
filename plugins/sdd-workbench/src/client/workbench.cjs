/** Main workbench page: feature list, document tabs, and stage-command copy. */

const React = require('react')
const { useCallback, useEffect, useMemo, useState } = React
const { CSS, DOC_TABS, DOC_PATHS, STAGE_COMMANDS, suggestStage } = require('./styles.cjs')
const { renderMarkdown } = require('./markdown.cjs')

/**
 * @param {string} path - Same-origin JSON endpoint.
 * @param {AbortSignal} signal - Request cancellation.
 * @returns {Promise<any>} Parsed body.
 */
async function getJson(path, signal) {
  const response = await fetch(path, { signal, headers: { accept: 'application/json' } })
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(body?.message ?? `请求失败（HTTP ${response.status}）`)
  }
  return body
}

/**
 * @param {string} text - Command to place on the clipboard.
 */
async function copyText(text) {
  if (navigator.clipboard?.writeText !== undefined) {
    try {
      await navigator.clipboard.writeText(text)
      return
    } catch {
      // Clipboard permission can be denied; the textarea fallback below still works.
    }
  }
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  const copied = document.execCommand('copy')
  document.body.removeChild(area)
  if (!copied) throw new Error('浏览器未允许写入剪贴板')
}

/**
 * @param {string} stage - my-ai-infra command id.
 * @param {string} featureName - `NNN-slug` directory name.
 * @returns {string} The literal user command.
 */
function formatCommand(stage, featureName) {
  return `/${stage} ${featureName}`
}

/**
 * Map a relative Markdown link back to a document tab.
 *
 * @param {string} href - Link target from the rendered document.
 * @param {string} currentKey - Tab currently displayed.
 * @returns {string | null} Target tab key, or null when the link is not a registered artifact.
 */
function resolveDocKey(href, currentKey) {
  if (href.startsWith('#')) return null
  const base = DOC_PATHS[currentKey]
  if (base === undefined) return null
  const slash = base.lastIndexOf('/')
  const baseDir = slash < 0 ? '' : base.slice(0, slash + 1)
  let resolved
  try {
    resolved = decodeURIComponent(new URL(href, `http://local/${baseDir}`).pathname.replace(/^\//, ''))
  } catch {
    return null
  }
  const match = DOC_TABS.find(tab => tab.path === resolved || resolved.endsWith(`/${tab.path}`))
  return match?.key ?? null
}

/**
 * @param {string} text - Chip label.
 * @returns {React.ReactElement} A compact metadata chip.
 */
function chip(text) {
  return React.createElement('span', { className: 'sddwb-chip' }, text)
}

/**
 * Render the workbench page registered in the `main` slot.
 *
 * @returns {React.ReactElement} The page.
 */
function WorkbenchPage() {
  const [featuresState, setFeaturesState] = useState({ status: 'loading', data: null, error: '' })
  const [selectedName, setSelectedName] = useState(null)
  const [docKey, setDocKey] = useState('brief')
  const [docState, setDocState] = useState({ status: 'idle', content: '', error: '' })
  const [stage, setStage] = useState('my-auto-feature')
  const [copied, setCopied] = useState('idle')
  const [reloadToken, setReloadToken] = useState(0)
  const [docReloadToken, setDocReloadToken] = useState(0)

  const selected = useMemo(() => {
    const list = featuresState.data?.features ?? []
    return list.find(feature => feature.name === selectedName) ?? null
  }, [featuresState.data, selectedName])

  useEffect(() => {
    const controller = new AbortController()
    setFeaturesState(previous => ({ status: 'loading', data: previous.data, error: '' }))
    getJson('/sdd-workbench/features', controller.signal)
      .then((data) => {
        setFeaturesState({ status: 'ready', data, error: '' })
        setSelectedName((previous) => {
          if (previous !== null && data.features.some(feature => feature.name === previous)) return previous
          return data.features[0]?.name ?? null
        })
      })
      .catch((error) => {
        if (error.name === 'AbortError') return
        setFeaturesState({ status: 'error', data: null, error: error.message })
      })
    return () => controller.abort()
  }, [reloadToken])

  useEffect(() => {
    if (selected === null) return
    setDocKey('brief')
    setStage(suggestStage(selected.docs))
  }, [selected?.name])

  useEffect(() => {
    if (selected === null) {
      setDocState({ status: 'idle', content: '', error: '' })
      return
    }
    if (selected.docs[docKey] !== true) {
      setDocState({ status: 'missing', content: '', error: '' })
      return
    }
    const controller = new AbortController()
    setDocState({ status: 'loading', content: '', error: '' })
    const url = `/sdd-workbench/doc?feature=${encodeURIComponent(selected.name)}&doc=${encodeURIComponent(docKey)}`
    getJson(url, controller.signal)
      .then((data) => {
        setDocState({ status: 'ready', content: data.content, error: '' })
      })
      .catch((error) => {
        if (error.name === 'AbortError') return
        setDocState({ status: 'error', content: '', error: error.message })
      })
    return () => controller.abort()
  }, [selected, docKey, docReloadToken])

  useEffect(() => {
    if (copied === 'idle') return
    const timer = setTimeout(() => setCopied('idle'), 2400)
    return () => clearTimeout(timer)
  }, [copied])

  const command = selected === null ? '' : formatCommand(stage, selected.name)

  const handleCopy = useCallback(async () => {
    if (command === '') return
    try {
      await copyText(command)
      setCopied('copied')
    } catch {
      setCopied('error')
    }
  }, [command])

  const handleDocClick = useCallback((event) => {
    const target = event.target
    const anchor = target !== null && typeof target.closest === 'function' ? target.closest('a') : null
    if (anchor === null) return
    const href = anchor.getAttribute('href')
    if (href === null || href === '') {
      event.preventDefault()
      return
    }
    if (/^https?:\/\//i.test(href)) {
      event.preventDefault()
      window.open(href, '_blank', 'noopener,noreferrer')
      return
    }
    if (/^(mailto:|tel:)/i.test(href)) return
    event.preventDefault()
    const next = resolveDocKey(href, docKey)
    if (next !== null) setDocKey(next)
  }, [docKey])

  const features = featuresState.data?.features ?? []
  const specsRoot = featuresState.data?.specsRoot ?? ''

  const header = React.createElement('header', { className: 'sddwb-header' },
    React.createElement('div', null,
      React.createElement('h1', { className: 'sddwb-heading' }, 'SDD 工作台'),
      React.createElement('p', { className: 'sddwb-subtitle' }, '只读 · 当前工作区的 mai-specs'),
    ),
    React.createElement('div', { className: 'sddwb-actions' },
      React.createElement('button', {
        type: 'button',
        className: 'sddwb-button',
        onClick: () => setReloadToken(value => value + 1),
        disabled: featuresState.status === 'loading',
      }, featuresState.status === 'loading' ? '刷新中…' : '刷新'),
    ),
  )

  if (featuresState.status === 'loading' && features.length === 0) {
    return React.createElement('div', { className: 'sddwb-root' },
      React.createElement('style', null, CSS),
      header,
      React.createElement('div', { className: 'sddwb-state' }, '加载中…'),
    )
  }

  if (featuresState.status === 'error') {
    return React.createElement('div', { className: 'sddwb-root' },
      React.createElement('style', null, CSS),
      header,
      React.createElement('div', { className: 'sddwb-state', 'data-kind': 'error' },
        React.createElement('p', null, featuresState.error || '加载 Feature 失败'),
        specsRoot === '' ? null : React.createElement('p', null, '扫描路径：', React.createElement('code', null, specsRoot)),
        React.createElement('button', {
          type: 'button',
          className: 'sddwb-button',
          onClick: () => setReloadToken(value => value + 1),
        }, '重试'),
      ),
    )
  }

  if (features.length === 0) {
    return React.createElement('div', { className: 'sddwb-root' },
      React.createElement('style', null, CSS),
      header,
      React.createElement('div', { className: 'sddwb-state' },
        React.createElement('p', null, '当前工作区没有可展示的 Feature。'),
        specsRoot === '' ? null : React.createElement('p', null, '扫描路径：', React.createElement('code', null, specsRoot)),
        React.createElement('p', null, '用 my-create-feature 创建 Feature 后点击刷新。'),
        React.createElement('button', {
          type: 'button',
          className: 'sddwb-button',
          onClick: () => setReloadToken(value => value + 1),
        }, '重试'),
      ),
    )
  }

  return React.createElement('div', { className: 'sddwb-root' },
    React.createElement('style', null, CSS),
    header,
    React.createElement('div', { className: 'sddwb-body' },
      React.createElement('aside', { className: 'sddwb-list', 'aria-label': 'Feature 列表' },
        features.map(feature => React.createElement('button', {
          key: feature.name,
          type: 'button',
          className: 'sddwb-feature',
          'data-active': feature.name === selectedName ? 'true' : 'false',
          'aria-current': feature.name === selectedName ? 'true' : undefined,
          onClick: () => {
            setSelectedName(feature.name)
            setDocKey('brief')
          },
        },
        React.createElement('span', { className: 'sddwb-feature-title' }, `${feature.id} · ${feature.title}`),
        feature.summary === '' ? null : React.createElement('span', { className: 'sddwb-feature-summary' }, feature.summary),
        React.createElement('span', { className: 'sddwb-feature-meta' },
          chip(feature.profile),
          chip(feature.phase),
          chip(feature.priority),
        ),
        React.createElement('span', { className: 'sddwb-dots', 'aria-hidden': true },
          DOC_TABS.map(tab => React.createElement('span', {
            key: tab.key,
            className: 'sddwb-dot',
            'data-on': feature.docs[tab.key] === true ? 'true' : 'false',
          })),
        ))),
      ),
      React.createElement('section', { className: 'sddwb-detail' },
        featuresState.data?.layoutWarning === undefined ? null
          : React.createElement('p', { className: 'sddwb-warning' }, featuresState.data.layoutWarning),
        selected === null ? React.createElement('div', { className: 'sddwb-state' }, '选择一个 Feature')
          : React.createElement(React.Fragment, null,
            React.createElement('h2', { className: 'sddwb-detail-title' }, `${selected.id} · ${selected.title}`),
            React.createElement('p', { className: 'sddwb-detail-summary' }, selected.summary === '' ? '（无一句话描述）' : selected.summary),
            React.createElement('div', { className: 'sddwb-detail-meta' },
              chip(`Profile ${selected.profile}`),
              chip(`Phase ${selected.phase}`),
              chip(`优先级 ${selected.priority}`),
              chip(`负责人 ${selected.owner}`),
            ),
            React.createElement('div', { className: 'sddwb-command' },
              React.createElement('span', { className: 'sddwb-command-label' }, '阶段命令'),
              React.createElement('select', {
                className: 'sddwb-select',
                value: stage,
                'aria-label': '选择阶段命令',
                onChange: event => setStage(event.target.value),
              }, STAGE_COMMANDS.map(option => React.createElement('option', { key: option.id, value: option.id }, option.label))),
              React.createElement('button', {
                type: 'button',
                className: 'sddwb-button',
                'data-primary': 'true',
                onClick: handleCopy,
              }, copied === 'copied' ? '已复制' : copied === 'error' ? '复制失败，重试' : '复制命令'),
              React.createElement('code', { className: 'sddwb-command-code' }, command),
            ),
            React.createElement('p', { className: 'sddwb-note' },
              '按产物推断的下一步只是提示；产物存在 ≠ 评审通过。复制后粘贴到对话输入框执行。'),
            React.createElement('div', { className: 'sddwb-tabs', role: 'tablist' },
              DOC_TABS.map(tab => React.createElement('button', {
                key: tab.key,
                type: 'button',
                role: 'tab',
                className: 'sddwb-tab',
                'data-active': docKey === tab.key ? 'true' : 'false',
                'aria-selected': docKey === tab.key ? 'true' : 'false',
                onClick: () => setDocKey(tab.key),
              },
              tab.label,
              React.createElement('span', {
                className: 'sddwb-tab-dot',
                'data-on': selected.docs[tab.key] === true ? 'true' : 'false',
                'aria-hidden': true,
              })))),
            docState.status === 'missing'
              ? React.createElement('div', { className: 'sddwb-missing' },
                '尚未生成：',
                React.createElement('code', null, DOC_PATHS[docKey]),
              )
              : docState.status === 'loading'
                ? React.createElement('div', { className: 'sddwb-state' }, '加载中…')
                : docState.status === 'error'
                  ? React.createElement('div', { className: 'sddwb-state', 'data-kind': 'error' },
                    React.createElement('p', null, docState.error || '读取文档失败'),
                    React.createElement('button', {
                      type: 'button',
                      className: 'sddwb-button',
                      onClick: () => setDocReloadToken(value => value + 1),
                    }, '重试'))
                  : docState.status === 'ready'
                    ? React.createElement('div', {
                      className: 'sddwb-doc',
                      onClick: handleDocClick,
                      dangerouslySetInnerHTML: { __html: renderMarkdown(docState.content) },
                    })
                    : null,
          ),
      ),
    ),
  )
}

module.exports = { WorkbenchPage }
