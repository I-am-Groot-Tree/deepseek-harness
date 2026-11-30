import assert from 'node:assert/strict'
import { mkdtemp, mkdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { apply, Config } from '../index.js'

/**
 * @param {import('node:test').TestContext} t - Test context that owns cleanup.
 * @returns {Promise<string>} Workspace root.
 */
async function fixture(t) {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'sdd-workbench-routes-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const feature = join(root, 'mai-specs/999-sdd-workbench')
  await mkdir(join(feature, 'spec'), { recursive: true })
  await writeFile(join(feature, 'BRIEF.md'), '# 999: SDD 工作台\n\n| Phase | draft |\n\n## 一句话描述\n\n只读工作台\n')
  await writeFile(join(feature, 'spec/PRD.md'), '# PRD\n\n内容\n')
  return root
}

/**
 * @param {string} root - Workspace root handed to the Host plugin.
 * @returns {{ routes: object[], ctx: object }} Captured route registrations.
 */
function mount(root) {
  const routes = []
  const ctx = {
    workspaceRegistry: { get: id => id === 'selected' ? { path: root } : undefined },
    webServer: {
      register: (route) => {
        routes.push(route)
        return () => {}
      },
    },
    effect: (callback) => {
      callback()
      return () => {}
    },
    logger: { warn: () => {} },
  }
  apply(ctx, Config['~standard'].validate(undefined).value)
  return { routes, ctx }
}

/**
 * @param {string} method - HTTP method.
 * @param {string} url - Request target.
 * @returns {object} Minimal request.
 */
function request(method, url) {
  return { method, url }
}

/** @returns {object} Minimal response that records status, headers, and body. */
function response() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value
    },
    end(body) {
      this.body = String(body ?? '')
    },
  }
}

const owner = { principal: { kind: 'owner' } }
const guest = { principal: { kind: 'guest' } }

test('features route returns owner JSON', async (t) => {
  const root = await fixture(t)
  const { routes } = mount(root)
  const route = routes.find(item => item.path === '/sdd-workbench/features')
  const res = response()
  await route.handler(request('GET', '/sdd-workbench/features?workspaceId=selected'), res, owner)
  assert.equal(res.statusCode, 200)
  const body = JSON.parse(res.body)
  assert.equal(body.features.length, 1)
  assert.equal(body.features[0].name, '999-sdd-workbench')
  assert.equal(body.features[0].docs.prd, true)
})

test('features route rejects non-owners', async (t) => {
  const root = await fixture(t)
  const { routes } = mount(root)
  const route = routes.find(item => item.path === '/sdd-workbench/features')
  const res = response()
  await route.handler(request('GET', '/sdd-workbench/features?workspaceId=selected'), res, guest)
  assert.equal(res.statusCode, 403)
  assert.equal(JSON.parse(res.body).code, 'forbidden')
})

test('features route only accepts GET', async (t) => {
  const root = await fixture(t)
  const { routes } = mount(root)
  const route = routes.find(item => item.path === '/sdd-workbench/features')
  const res = response()
  await route.handler(request('POST', '/sdd-workbench/features'), res, owner)
  assert.equal(res.statusCode, 405)
})

test('doc route returns a registered document', async (t) => {
  const root = await fixture(t)
  const { routes } = mount(root)
  const route = routes.find(item => item.path === '/sdd-workbench/doc')
  const res = response()
  await route.handler(request('GET', '/sdd-workbench/doc?workspaceId=selected&feature=999-sdd-workbench&doc=prd'), res, owner)
  assert.equal(res.statusCode, 200)
  const body = JSON.parse(res.body)
  assert.equal(body.path, 'spec/PRD.md')
  assert.match(body.content, /# PRD/)
})

test('doc route rejects missing parameters and unknown keys', async (t) => {
  const root = await fixture(t)
  const { routes } = mount(root)
  const route = routes.find(item => item.path === '/sdd-workbench/doc')
  const missing = response()
  await route.handler(request('GET', '/sdd-workbench/doc?workspaceId=selected&feature=999-sdd-workbench'), missing, owner)
  assert.equal(missing.statusCode, 400)
  assert.equal(JSON.parse(missing.body).code, 'missing-parameter')
  const unknown = response()
  await route.handler(request('GET', '/sdd-workbench/doc?workspaceId=selected&feature=999-sdd-workbench&doc=../../BRIEF.md'), unknown, owner)
  assert.equal(unknown.statusCode, 400)
  assert.equal(JSON.parse(unknown.body).code, 'unknown-doc')
})

test('doc route returns 404 for a document that is not generated', async (t) => {
  const root = await fixture(t)
  const { routes } = mount(root)
  const route = routes.find(item => item.path === '/sdd-workbench/doc')
  const res = response()
  await route.handler(request('GET', '/sdd-workbench/doc?workspaceId=selected&feature=999-sdd-workbench&doc=codeReview'), res, owner)
  assert.equal(res.statusCode, 404)
  assert.equal(JSON.parse(res.body).code, 'doc-not-generated')
})

test('requires a registered workspace for both routes', async (t) => {
  const { routes } = mount(await fixture(t))
  for (const route of routes) {
    for (const [query, status, code] of [
      ['', 400, 'missing-parameter'],
      ['?workspaceId=deleted', 404, 'workspace-not-found'],
    ]) {
      const res = response()
      await route.handler(request('GET', route.path + query), res, owner)
      assert.equal(res.statusCode, status)
      assert.equal(JSON.parse(res.body).code, code)
    }
  }
})

test('resolves the document size limit from the plugin config', () => {
  const { validate } = Config['~standard']
  assert.deepEqual(validate(undefined).value, { maxDocBytes: 1024 * 1024 })
  assert.deepEqual(validate({ maxDocBytes: 2048 }).value, { maxDocBytes: 2048 })
  for (const invalid of [{ maxDocBytes: 0 }, { maxDocBytes: 1.5 }, { maxDocBytes: '1' }, { other: 1 }, []]) {
    assert.ok(validate(invalid).issues?.length, JSON.stringify(invalid))
  }
})
