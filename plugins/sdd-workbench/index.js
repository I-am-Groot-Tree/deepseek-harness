/** Owner-only JSON routes for the selected Workspace's SDD documents. */
import { DEFAULT_MAX_DOC_BYTES, listFeatures, readFeatureDoc, SddError, toErrorPayload } from './lib/sdd.js'

/** Cordis plugin name. */
export const name = 'sdd-workbench'
/** Host services the routes require. */
export const inject = ['webServer', 'workspaceRegistry']

function configIssue(message, key) {
  return { issues: [{ message, ...key === undefined ? {} : { path: [key] } }] }
}

/**
 * Standard Schema validator for the plugin config. `maxDocBytes` is the per-file read limit for
 * layouts, briefs and documents, a positive safe integer that defaults to 1 MiB.
 */
export const Config = Object.freeze({
  '~standard': Object.freeze({
    version: 1,
    vendor: 'sdd-workbench',
    validate(value) {
      if (value === undefined || value === null) return { value: { maxDocBytes: DEFAULT_MAX_DOC_BYTES } }
      if (typeof value !== 'object' || Array.isArray(value)) return configIssue('Config must be an object.')
      for (const key of Object.keys(value)) {
        if (key !== 'maxDocBytes') return configIssue('Unknown config key: ' + key, key)
      }
      const maxDocBytes = value.maxDocBytes ?? DEFAULT_MAX_DOC_BYTES
      if (!Number.isSafeInteger(maxDocBytes) || maxDocBytes <= 0) {
        return configIssue('maxDocBytes must be a positive integer.', 'maxDocBytes')
      }
      return { value: { maxDocBytes } }
    },
  }),
})

function sendJson(res, status, value) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(value))
}

function required(params, key) {
  const value = params.get(key)
  if (!value) throw new SddError(400, 'missing-parameter', 'Missing query parameter: ' + key)
  return value
}

/**
 * Register read-only routes that resolve workspaceId through the Host registry.
 * @param {object} ctx - Cordis context providing the Web server and Workspace registry.
 * @param {{ maxDocBytes: number }} config - Config resolved by `Config`.
 */
export function apply(ctx, config) {
  const limits = { maxDocBytes: config.maxDocBytes }
  function register(path, read) {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact', path, auth: 'required',
      handler: async (req, res, peer) => {
        if (peer?.principal?.kind !== 'owner') {
          sendJson(res, 403, { code: 'forbidden', message: 'Owner access required.' })
          return
        }
        if (req.method !== 'GET') {
          sendJson(res, 405, { code: 'method-not-allowed', message: 'GET only.' })
          return
        }
        try {
          const params = new URL(req.url, 'http://localhost').searchParams
          const workspace = ctx.workspaceRegistry.get(required(params, 'workspaceId'))
          if (!workspace) throw new SddError(404, 'workspace-not-found', 'Workspace not found.')
          sendJson(res, 200, await read(workspace.path, params))
        } catch (error) {
          const { status, code, message } = toErrorPayload(error)
          if (status === 500) ctx.logger?.warn('SDD workspace read failed: %s', error)
          sendJson(res, status, { code, message })
        }
      },
    }), path)
  }

  register('/sdd-workbench/features', root => listFeatures(root, limits))
  register('/sdd-workbench/doc', (root, params) =>
    readFeatureDoc(root, required(params, 'feature'), required(params, 'doc'), limits))
}
