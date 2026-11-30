/** Feature navigation and document preview for the active DSH Workspace. */
import React, { createElement as h, useEffect, useState } from 'react'
import enLocale from '../../locale/en.json'
import { headingId } from './anchors.js'
import { renderMarkdown } from './markdown.js'
import { CSS, DOC_TABS, STAGE_COMMANDS, suggestStage } from './styles.js'

const messages = enLocale.ui

function endpoint(route, params) {
  const url = new URL('sdd-workbench/' + route, document.baseURI)
  url.search = new URLSearchParams(params).toString()
  return url.href
}

/** A response belongs to the URL that requested it, including its Workspace ID. */
function useJson(url, revision) {
  const [state, setState] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    setState(previous => ({ url, status: 'loading', data: previous?.url === url ? previous.data : null }))
    async function load() {
      const response = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } })
      if (!response.ok) {
        const body = await response.json().catch(() => null)
        const key = 'error.' + body?.code
        throw Object.assign(new Error('Workspace request failed'), {
          key: Object.hasOwn(messages, key) ? key : 'error.http', status: response.status,
        })
      }
      const data = await response.json()
      if (!controller.signal.aborted) setState({ url, status: 'ready', data })
    }
    load().catch(error => {
      if (!controller.signal.aborted) setState({ url, status: 'error', error, data: null })
    })
    return () => controller.abort()
  }, [url, revision])
  return state?.url === url ? state : { status: 'loading', data: null }
}

function errorText(t, error) {
  return t(error.key ?? 'error.network', { status: error.status })
}

async function copyText(text) {
  // A denied clipboard write falls through to the user-gesture copy below.
  const copied = navigator.clipboard?.writeText
    ? await navigator.clipboard.writeText(text).then(() => true, () => false)
    : false
  if (copied) return
  const area = document.createElement('textarea')
  area.value = text
  area.readOnly = true
  area.style.cssText = 'position:fixed;opacity:0'
  document.body.appendChild(area)
  try {
    area.select()
    if (!document.execCommand('copy')) throw new Error('Clipboard unavailable')
  } finally {
    area.remove()
  }
}

/**
 * @param {string} text - Percent-encoded text from a link.
 * @returns {string | undefined} Decoded text, or undefined for malformed escapes.
 */
function decode(text) {
  try {
    return decodeURIComponent(text)
  } catch (malformedEscape) {
    // A link with a malformed escape names no heading or artifact.
    return undefined
  }
}

/** Only links to another registered artifact of this Feature select a tab. */
function linkedTab(href, currentPath, paths) {
  if (/^(?:[#/\\]|[a-z][a-z\d+.-]*:)/i.test(href)) return undefined
  try {
    const base = new URL(currentPath.split('/').map(encodeURIComponent).join('/'), 'https://sdd.invalid/feature/')
    const target = new URL(href, base)
    const pathname = decode(target.pathname)
    return DOC_TABS.find(key => pathname === '/feature/' + paths[key])
  } catch (invalidLink) {
    return undefined
  }
}

function chip(text) {
  return h('span', { className: 'sddwb-chip' }, text)
}

function DocumentPane({ workspaceId, featureName, docKey, paths, revision, onSelect, t }) {
  const [retry, setRetry] = useState(0)
  const [unsupported, setUnsupported] = useState(null)
  const url = endpoint('doc', { workspaceId, feature: featureName, doc: docKey })
  const result = useJson(url, revision + retry)
  if (result.status === 'error') {
    return h('div', { className: 'sddwb-state', 'data-kind': 'error' },
      h('p', null, errorText(t, result.error)),
      h('button', { type: 'button', className: 'sddwb-button', onClick: () => setRetry(n => n + 1) }, t('retry')))
  }
  // A refresh keeps the previous content on screen until the new response arrives.
  if (!result.data) return h('div', { className: 'sddwb-state' }, t('loading'))
  function follow(event) {
    const anchor = event.target.closest?.('a')
    if (!anchor) return
    const href = anchor.getAttribute('href') ?? ''
    if (/^(mailto:|tel:)/i.test(href)) return
    event.preventDefault()
    setUnsupported(null)
    if (/^https?:\/\//i.test(href)) {
      window.open(href, '_blank', 'noopener,noreferrer')
      return
    }
    if (href.startsWith('#')) {
      const fragment = decode(href.slice(1))
      const id = fragment && headingId(fragment)
      const target = id && Array.from(event.currentTarget.querySelectorAll('[id]')).find(element => element.id === id)
      if (target) target.scrollIntoView({ block: 'start' })
      else setUnsupported(href)
      return
    }
    const key = linkedTab(href, result.data.path, paths)
    if (key) onSelect(key)
    else setUnsupported(href)
  }
  return h(React.Fragment, null,
    unsupported && h('p', { className: 'sddwb-warning', role: 'status' }, t('unsupportedLink', { href: unsupported })),
    h('div', { className: 'sddwb-doc', onClick: follow,
      dangerouslySetInnerHTML: { __html: renderMarkdown(result.data.content) } }))
}

function FeatureDetail({ feature, workspaceId, paths, revision, t }) {
  const [docKey, setDocKey] = useState('brief')
  const [manualStage, setManualStage] = useState(null)
  const [copyState, setCopyState] = useState('copy')
  const stage = manualStage ?? suggestStage(feature.docs)
  const command = '/' + stage + ' ' + feature.name
  useEffect(() => {
    if (copyState === 'copy') return
    const timer = setTimeout(() => setCopyState('copy'), 3000)
    return () => clearTimeout(timer)
  }, [copyState])
  async function copy() {
    try {
      await copyText(command)
      setCopyState('copied')
    } catch (clipboardUnavailable) {
      setCopyState('copyFailed')
    }
  }
  const value = text => text || t('unspecified')
  return h(React.Fragment, null,
    h('h2', { className: 'sddwb-detail-title' }, feature.id + ' · ' + feature.title),
    h('p', { className: 'sddwb-detail-summary' }, feature.summary || t('noSummary')),
    h('div', { className: 'sddwb-detail-meta' },
      chip(t('profile', { value: value(feature.profile) })), chip(t('phase', { value: value(feature.phase) })),
      chip(t('priority', { value: value(feature.priority) })), chip(t('owner', { value: value(feature.owner) }))),
    h('div', { className: 'sddwb-command' },
      h('span', { className: 'sddwb-command-label' }, t('stage')),
      h('select', { className: 'sddwb-select', 'aria-label': t('selectStage'), value: stage,
        onChange: event => { setManualStage(event.target.value); setCopyState('copy') } },
      STAGE_COMMANDS.map(id => h('option', { key: id, value: id }, t('stage.' + id) + ' · ' + id))),
      h('button', { type: 'button', className: 'sddwb-button', 'data-primary': 'true', onClick: copy }, t(copyState)),
      h('code', { className: 'sddwb-command-code' }, command)),
    h('p', { className: 'sddwb-note' }, t('note')),
    h('div', { className: 'sddwb-tabs', role: 'tablist' }, DOC_TABS.map(key =>
      h('button', { key, type: 'button', role: 'tab', className: 'sddwb-tab', 'aria-selected': key === docKey,
        'data-active': key === docKey, onClick: () => setDocKey(key) }, t('tab.' + key),
      h('span', { className: 'sddwb-tab-dot', 'data-on': feature.docs[key], 'aria-hidden': true })))),
    feature.docs[docKey]
      ? h(DocumentPane, { workspaceId, featureName: feature.name, docKey, paths, revision, onSelect: setDocKey, t })
      : h('div', { className: 'sddwb-missing' }, t('missing'), ' · ', h('code', null, paths[docKey])))
}

function WorkspaceView({ workspace, t }) {
  const [revision, setRevision] = useState(0)
  const [name, setName] = useState(null)
  const { status, data, error } = useJson(endpoint('features', { workspaceId: workspace.workspaceId }), revision)
  const refresh = () => setRevision(n => n + 1)
  const header = h('header', { className: 'sddwb-header' },
    h('div', null, h('h1', { className: 'sddwb-heading' }, t('title')),
      h('p', { className: 'sddwb-subtitle' }, t('subtitle'))),
    h('button', { type: 'button', className: 'sddwb-button', disabled: status === 'loading', onClick: refresh },
      t(status === 'loading' ? 'refreshing' : 'refresh')))
  const features = data?.features ?? []
  const selected = features.find(row => row.name === name) ?? features[0]
  const unreadable = data?.unreadable?.length
    ? h('p', { className: 'sddwb-warning' }, t('unreadable', { names: data.unreadable.join(', ') }))
    : null
  let body
  if (status === 'loading' && !data) {
    body = h('div', { className: 'sddwb-state' }, t('loading'))
  } else if (status === 'error' || !selected) {
    const path = data?.specsRoot ?? workspace.path.replace(/[\\/]$/, '') + '/mai-specs'
    body = h('div', { className: 'sddwb-state', 'data-kind': status },
      h('p', null, error ? errorText(t, error) : t('empty')),
      error ? null : unreadable,
      h('p', null, t('scanPath'), ' · ', h('code', null, path)),
      error ? null : h('p', null, t('emptyHint')),
      h('button', { type: 'button', className: 'sddwb-button', onClick: refresh }, t('retry')))
  } else {
    body = h('div', { className: 'sddwb-body' },
      h('aside', { className: 'sddwb-list', 'aria-label': t('list') },
        features.map(feature => h('button', { key: feature.name, type: 'button', className: 'sddwb-feature',
          'data-active': feature === selected, 'aria-current': feature === selected || undefined,
          onClick: () => setName(feature.name) },
        h('span', { className: 'sddwb-feature-title' }, feature.id + ' · ' + feature.title),
        feature.summary && h('span', { className: 'sddwb-feature-summary' }, feature.summary),
        h('span', { className: 'sddwb-feature-meta' }, chip(feature.profile || t('unspecified')),
          chip(feature.phase || t('unspecified')), chip(feature.priority || t('unspecified'))),
        h('span', { className: 'sddwb-dots', 'aria-hidden': true },
          DOC_TABS.map(key => h('span', { key, className: 'sddwb-dot', 'data-on': feature.docs[key] })))))),
      h('section', { className: 'sddwb-detail' },
        data.layoutWarning && h('p', { className: 'sddwb-warning' }, t('layoutWarning')),
        unreadable,
        h(FeatureDetail, { key: selected.name, feature: selected, workspaceId: workspace.workspaceId,
          paths: data.paths, revision, t })))
  }
  return h(React.Fragment, null, header, body)
}

/**
 * @param {object} props - Global slot hooks and the workbench translator.
 * @returns {React.ReactElement} The panel for the main Session's owning Workspace.
 */
function WorkbenchPage({ useSessions, useWorkspaces, t }) {
  const sessionId = useSessions(state => Object.values(state.byId).find(row => row.retainedBy.mainView > 0)?.id)
  const workspaces = useWorkspaces(state => state)
  const workspace = workspaces.items.find(row => row.sessionIds.includes(sessionId))
  return h('div', { className: 'sddwb-root' }, h('style', null, CSS),
    workspace ? h(WorkspaceView, { key: workspace.workspaceId, workspace, t })
      : h('div', { className: 'sddwb-state' }, t(workspaces.phase === 'ready' ? 'chooseWorkspace' : 'loading')))
}

export { WorkbenchPage }
