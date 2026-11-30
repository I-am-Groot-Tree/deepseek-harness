import assert from 'node:assert/strict'
import { lstat, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { DEFAULT_MAX_DOC_BYTES as MAX_DOC_BYTES, listFeatures, readFeatureDoc, SddError } from '../lib/sdd.js'

const limits = { maxDocBytes: MAX_DOC_BYTES }

/**
 * @param {import('node:test').TestContext} t - Test context that owns cleanup.
 * @returns {Promise<{ root: string, specs: string, feature: string }>} Fixture paths.
 */
async function fixture(t) {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'sdd-workbench-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const specs = join(root, 'mai-specs')
  const feature = join(specs, '999-sdd-workbench')
  for (const directory of ['spec', 'design', 'test', 'review']) {
    await mkdir(join(feature, directory), { recursive: true })
  }
  await writeFile(join(feature, 'BRIEF.md'), [
    '# 999: SDD 工作台',
    '',
    '| 项 | 值 |',
    '|---|---|',
    '| Phase | draft |',
    '| Profile | standard |',
    '| 优先级 | P1 |',
    '| 负责人 | tester |',
    '',
    '## 一句话描述',
    '',
    '只读工作台',
    '',
  ].join('\n'))
  await writeFile(join(feature, 'spec/PRD.md'), '# PRD\n\n正文\n')
  await writeFile(join(feature, 'design/TECH_DESIGN.md'), '# Design\n')
  await writeFile(join(feature, 'test/TEST_PLAN.md'), '# Test plan\n')
  await writeFile(join(feature, 'review/design_review.md'), '# Design review\n')
  return { root, specs, feature }
}

test('lists a feature and parses its BRIEF metadata and artifacts', async (t) => {
  const { root } = await fixture(t)
  const result = await listFeatures(root, limits)
  assert.equal(result.features.length, 1)
  const feature = result.features[0]
  assert.equal(feature.name, '999-sdd-workbench')
  assert.equal(feature.id, '999')
  assert.equal(feature.slug, 'sdd-workbench')
  assert.equal(feature.title, 'SDD 工作台')
  assert.equal(feature.phase, 'draft')
  assert.equal(feature.profile, 'standard')
  assert.equal(feature.priority, 'P1')
  assert.equal(feature.owner, 'tester')
  assert.equal(feature.summary, '只读工作台')
  assert.deepEqual(feature.docs, {
    brief: true,
    prd: true,
    design: true,
    testPlan: true,
    designReview: true,
    codeReview: false,
  })
})

test('returns an empty list when mai-specs is absent', async (t) => {
  const root = await mkdtemp(join(await realpath(tmpdir()), 'sdd-workbench-empty-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const result = await listFeatures(root, limits)
  assert.deepEqual(result.features, [])
  assert.match(result.layoutWarning, /mai-specs/)
})

test('reads a registered document by key', async (t) => {
  const { root } = await fixture(t)
  const doc = await readFeatureDoc(root, '999-sdd-workbench', 'prd', limits)
  assert.equal(doc.doc, 'prd')
  assert.equal(doc.path, 'spec/PRD.md')
  assert.match(doc.content, /# PRD/)
  assert.ok(doc.bytes > 0)
})

test('returns 404 for a document that is not generated', async (t) => {
  const { root } = await fixture(t)
  await assert.rejects(readFeatureDoc(root, '999-sdd-workbench', 'codeReview', limits), error => {
    assert.ok(error instanceof SddError)
    assert.equal(error.status, 404)
    return true
  })
})

test('rejects an unknown document key', async (t) => {
  const { root } = await fixture(t)
  await assert.rejects(readFeatureDoc(root, '999-sdd-workbench', '../../BRIEF.md', limits), error => {
    assert.ok(error instanceof SddError)
    assert.equal(error.status, 400)
    return true
  })
})

test('rejects a feature name that is not NNN-slug', async (t) => {
  const { root } = await fixture(t)
  await assert.rejects(readFeatureDoc(root, '../999-sdd-workbench', 'brief', limits), error => {
    assert.ok(error instanceof SddError)
    assert.equal(error.status, 400)
    return true
  })
})

test('rejects a symlinked document instead of following it', async (t) => {
  const { root, specs, feature } = await fixture(t)
  const outside = join(specs, 'outside.md')
  await writeFile(outside, '# outside\n')
  await symlink(outside, join(feature, 'spec/link.md'))
  await writeFile(join(specs, 'FEATURE_LAYOUT.json'), JSON.stringify({
    version: 1,
    artifacts: [{ id: 'prd', path: 'spec/link.md' }],
  }))
  await assert.rejects(readFeatureDoc(root, '999-sdd-workbench', 'prd', limits), error => {
    assert.ok(error instanceof SddError)
    assert.equal(error.status, 404)
    return true
  })
})

test('falls back to default paths when FEATURE_LAYOUT.json escapes the feature', async (t) => {
  const { root, specs } = await fixture(t)
  await writeFile(join(specs, 'FEATURE_LAYOUT.json'), JSON.stringify({
    version: 1,
    artifacts: [{ id: 'prd', path: '../../outside.md' }],
  }))
  const result = await listFeatures(join(specs, '..'), limits)
  assert.equal(result.layout, 'default')
  assert.equal(result.layoutWarning, 'invalid-layout')
  const doc = await readFeatureDoc(root, '999-sdd-workbench', 'prd', limits)
  assert.equal(doc.path, 'spec/PRD.md')
})

test('rejects documents over the size limit', async (t) => {
  const { root, feature } = await fixture(t)
  await writeFile(join(feature, 'spec/PRD.md'), 'x'.repeat(MAX_DOC_BYTES + 1))
  await assert.rejects(readFeatureDoc(root, '999-sdd-workbench', 'prd', limits), error => {
    assert.ok(error instanceof SddError)
    assert.equal(error.status, 413)
    return true
  })
})

test('does not treat a symlinked feature directory as a feature', async (t) => {
  const { root, specs } = await fixture(t)
  const target = await mkdtemp(join(await realpath(tmpdir()), 'sdd-workbench-target-'))
  t.after(() => rm(target, { recursive: true, force: true }))
  await symlink(target, join(specs, '998-linked'))
  const result = await listFeatures(root, limits)
  assert.equal(result.features.some(feature => feature.name === '998-linked'), false)
})

test('keeps BRIEF.md as the fixed brief document', async (t) => {
  const { root } = await fixture(t)
  const brief = await readFeatureDoc(root, '999-sdd-workbench', 'brief', limits)
  assert.equal(brief.path, 'BRIEF.md')
  assert.match(await readFile(join(root, 'mai-specs/999-sdd-workbench/BRIEF.md'), 'utf8'), /SDD 工作台/)
})

test('uses one complete path table for discovery and reads after a rejected layout', async (t) => {
  const { root, specs } = await fixture(t)
  const artifacts = [{ id: 'prd', path: 'test/TEST_PLAN.md' }]
  const layout = join(specs, 'FEATURE_LAYOUT.json')
  await writeFile(layout, JSON.stringify({ version: 1, artifacts }))
  assert.equal((await listFeatures(root, limits)).paths.prd, 'test/TEST_PLAN.md')
  assert.equal((await readFeatureDoc(root, '999-sdd-workbench', 'prd', limits)).path, 'test/TEST_PLAN.md')
  await writeFile(layout, JSON.stringify({ version: 1, artifacts: [...artifacts, { id: 'design', path: null }] }))
  const fallback = await listFeatures(root, limits)
  assert.equal(fallback.layoutWarning, 'invalid-layout')
  assert.equal(fallback.paths.prd, 'spec/PRD.md')
  assert.equal((await readFeatureDoc(root, '999-sdd-workbench', 'prd', limits)).path, fallback.paths.prd)
})

test('applies the byte limit to summaries, layout configuration and document content', async (t) => {
  const { root, specs, feature } = await fixture(t)
  const content = 'x'.repeat(MAX_DOC_BYTES)
  await writeFile(join(feature, 'BRIEF.md'), content)
  assert.equal((await readFeatureDoc(root, '999-sdd-workbench', 'brief', limits)).bytes, MAX_DOC_BYTES)
  await writeFile(join(specs, 'FEATURE_LAYOUT.json'), content + 'x')
  assert.equal((await listFeatures(root, limits)).layoutWarning, 'invalid-layout')
  await writeFile(join(feature, 'BRIEF.md'), content + 'x')
  assert.deepEqual((await listFeatures(root, limits)).features, [])
  await assert.rejects(readFeatureDoc(root, '999-sdd-workbench', 'brief', limits), { status: 413 })
})

test('refuses linked summaries, layout files and specs directories', async (t) => {
  const { root, specs, feature } = await fixture(t)
  const alias = join(specs, '998-alias')
  await mkdir(alias)
  await symlink(join(feature, 'BRIEF.md'), join(alias, 'BRIEF.md'))
  assert.deepEqual((await listFeatures(root, limits)).features.map(item => item.name), ['999-sdd-workbench'])
  const config = join(specs, 'project-layout.json')
  await writeFile(config, JSON.stringify({ version: 1, artifacts: [{ id: 'prd', path: 'test/TEST_PLAN.md' }] }))
  await symlink(config, join(specs, 'FEATURE_LAYOUT.json'))
  const layout = await listFeatures(root, limits)
  assert.equal(layout.layoutWarning, 'invalid-layout')
  assert.equal(layout.paths.prd, 'spec/PRD.md')
  const nested = join(root, 'nested')
  await mkdir(nested)
  await symlink(specs, join(nested, 'mai-specs'), 'dir')
  await assert.rejects(listFeatures(nested, limits), { code: 'invalid-path' })
  await assert.rejects(readFeatureDoc(nested, '999-sdd-workbench', 'brief', limits), { code: 'invalid-path' })
})

test('reads a layout path that differs from the stored name only by case on a case-insensitive volume', async (t) => {
  const { root, specs, feature } = await fixture(t)
  try {
    await lstat(join(feature, 'design/tech_design.md'))
  } catch (caseSensitive) {
    t.skip('the temporary volume is case-sensitive')
    return
  }
  await writeFile(join(specs, 'FEATURE_LAYOUT.json'), JSON.stringify({
    version: 1,
    artifacts: [{ id: 'design', path: 'design/tech_design.md' }],
  }))
  assert.equal((await listFeatures(root, limits)).features[0].docs.design, true)
  const doc = await readFeatureDoc(root, '999-sdd-workbench', 'design', limits)
  assert.equal(doc.path, 'design/tech_design.md')
  assert.match(doc.content, /# Design/)
})

test('reports a Feature whose files fail to read instead of failing the list', async (t) => {
  const { root, specs } = await fixture(t)
  await mkdir(join(specs, '001-readable'))
  await writeFile(join(specs, '001-readable', 'BRIEF.md'), '# 001: Readable\n')
  await writeFile(join(specs, 'FEATURE_LAYOUT.json'), JSON.stringify({
    version: 1,
    artifacts: [{ id: 'prd', path: 'x'.repeat(300) + '.md' }],
  }))
  const result = await listFeatures(root, limits)
  assert.deepEqual(result.features.map(item => item.name), [])
  assert.deepEqual(result.unreadable, ['001-readable', '999-sdd-workbench'])
})

test('applies a configured byte limit', async (t) => {
  const { root } = await fixture(t)
  await assert.rejects(readFeatureDoc(root, '999-sdd-workbench', 'prd', { maxDocBytes: 4 }), { status: 413 })
  assert.equal((await readFeatureDoc(root, '999-sdd-workbench', 'prd', { maxDocBytes: 64 })).doc, 'prd')
})
