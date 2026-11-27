/**
 * Host half of the SDD workbench: two owner-only, read-only JSON routes over
 * the current workspace's `mai-specs/` directory.
 */

import { join } from 'node:path'
import { listFeatures, readFeatureDoc, toErrorPayload } from './lib/sdd.js'

const FEATURES_PATH = '/sdd-workbench/features'
const DOC_PATH = '/sdd-workbench/doc'

export const name = 'sdd-workbench'
export const inject = ['webServer', 'workingDirectory']

/**
 * @param {import('node:http').ServerResponse} res - Response to finish.
 * @param {number} status - HTTP status.
 * @param {unknown} value - JSON-serializable body.
 */
function sendJson(res, status, value) {
  const body = JSON.stringify(value)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(body)
}

/**
 * @param {import('node:http').ServerResponse} res - Response to finish.
 * @param {unknown} error - Failure raised by a read operation.
 */
function sendError(res, error) {
  const payload = toErrorPayload(error)
  sendJson(res, payload.status, { code: payload.code, message: payload.message })
}

/**
 * @param {{ principal?: { kind?: string } } | undefined} peer - Admitted requester.
 * @returns {boolean} Whether the requester owns this profile.
 */
function isOwner(peer) {
  return peer?.principal?.kind === 'owner'
}

/**
 * Register the workbench routes on the current profile.
 *
 * @param {object} ctx - Cordis context with `webServer` and `workingDirectory`.
 * @returns {void}
 */
export function apply(ctx) {
  const root = ctx.workingDirectory.defaultDirectory

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: FEATURES_PATH,
    auth: 'required',
    handler: async (req, res, peer) => {
      if (!isOwner(peer)) {
        sendJson(res, 403, { code: 'forbidden', message: 'owner access required' })
        return
      }
      if (req.method !== 'GET') {
        sendJson(res, 405, { code: 'method-not-allowed', message: 'GET only' })
        return
      }
      try {
        sendJson(res, 200, await listFeatures(root))
      } catch (error) {
        ctx.logger?.warn(`sdd-workbench: features failed: ${error instanceof Error ? error.message : String(error)}`)
        sendError(res, error)
      }
    },
  }), 'sdd-workbench: features')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: DOC_PATH,
    auth: 'required',
    handler: async (req, res, peer) => {
      if (!isOwner(peer)) {
        sendJson(res, 403, { code: 'forbidden', message: 'owner access required' })
        return
      }
      if (req.method !== 'GET') {
        sendJson(res, 405, { code: 'method-not-allowed', message: 'GET only' })
        return
      }
      try {
        const url = new URL(String(req.url), 'http://localhost')
        const feature = url.searchParams.get('feature')
        const doc = url.searchParams.get('doc')
        if (feature === null || doc === null) {
          sendJson(res, 400, { code: 'missing-parameter', message: 'feature and doc are required' })
          return
        }
        sendJson(res, 200, await readFeatureDoc(join(root, 'mai-specs'), feature, doc))
      } catch (error) {
        ctx.logger?.warn(`sdd-workbench: doc failed: ${error instanceof Error ? error.message : String(error)}`)
        sendError(res, error)
      }
    },
  }), 'sdd-workbench: doc')
}
