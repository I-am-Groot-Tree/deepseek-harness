import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { listFeatures, MAX_DOC_BYTES, readFeatureDoc, SddError } from '../lib/sdd.js'

/**
 * @param {import('node:test').TestContext} t - Test context that owns cleanup.
 * @returns {Promise<{ root: string, specs: string, feature: string }>} Fixture paths.
 */
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'sdd-workbench-'))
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
  const result = await listFeatures(root)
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
  const root = await mkdtemp(join(tmpdir(), 'sdd-workbench-empty-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const result = await listFeatures(root)
  assert.deepEqual(result.features, [])
  assert.match(result.layoutWarning, /mai-specs/)
})

test('reads a registered document by key', async (t) => {
  const { specs } = await fixture(t)
  const doc = await readFeatureDoc(specs, '999-sdd-workbench', 'prd')
  assert.equal(doc.doc, 'prd')
  assert.equal(doc.path, 'spec/PRD.md')
  assert.match(doc.content, /# PRD/)
  assert.ok(doc.bytes > 0)
})

test('returns 404 for a document that is not generated', async (t) => {
  const { specs } = await fixture(t)
  await assert.rejects(readFeatureDoc(specs, '999-sdd-workbench', 'codeReview'), error => {
    assert.ok(error instanceof SddError)
    assert.equal(error.status, 404)
    return true
  })
})

test('rejects an unknown document key', async (t) => {
  const { specs } = await fixture(t)
  await assert.rejects(readFeatureDoc(specs, '999-sdd-workbench', '../../BRIEF.md'), error => {
    assert.ok(error instanceof SddError)
    assert.equal(error.status, 400)
    return true
  })
})

test('rejects a feature name that is not NNN-slug', async (t) => {
  const { specs } = await fixture(t)
  await assert.rejects(readFeatureDoc(specs, '../999-sdd-workbench', 'brief'), error => {
    assert.ok(error instanceof SddError)
    assert.equal(error.status, 400)
    return true
  })
})

test('rejects a symlinked document instead of following it', async (t) => {
  const { specs, feature } = await fixture(t)
  const outside = join(specs, 'outside.md')
  await writeFile(outside, '# outside\n')
  await symlink(outside, join(feature, 'spec/link.md'))
  await writeFile(join(specs, 'FEATURE_LAYOUT.json'), JSON.stringify({
    version: 1,
    artifacts: [{ id: 'prd', path: 'spec/link.md' }],
  }))
  await assert.rejects(readFeatureDoc(specs, '999-sdd-workbench', 'prd'), error => {
    assert.ok(error instanceof SddError)
    assert.equal(error.status, 404)
    return true
  })
})

test('falls back to default paths when FEATURE_LAYOUT.json escapes the feature', async (t) => {
  const { specs } = await fixture(t)
  await writeFile(join(specs, 'FEATURE_LAYOUT.json'), JSON.stringify({
    version: 1,
    artifacts: [{ id: 'prd', path: '../../outside.md' }],
  }))
  const result = await listFeatures(join(specs, '..'))
  assert.equal(result.layout, 'default')
  assert.match(result.layoutWarning, /FEATURE_LAYOUT/)
  const doc = await readFeatureDoc(specs, '999-sdd-workbench', 'prd')
  assert.equal(doc.path, 'spec/PRD.md')
})

test('rejects documents over the size limit', async (t) => {
  const { specs, feature } = await fixture(t)
  await writeFile(join(feature, 'spec/PRD.md'), 'x'.repeat(MAX_DOC_BYTES + 1))
  await assert.rejects(readFeatureDoc(specs, '999-sdd-workbench', 'prd'), error => {
    assert.ok(error instanceof SddError)
    assert.equal(error.status, 413)
    return true
  })
})

test('does not treat a symlinked feature directory as a feature', async (t) => {
  const { root, specs } = await fixture(t)
  const target = await mkdtemp(join(tmpdir(), 'sdd-workbench-target-'))
  t.after(() => rm(target, { recursive: true, force: true }))
  await symlink(target, join(specs, '998-linked'))
  const result = await listFeatures(root)
  assert.equal(result.features.some(feature => feature.name === '998-linked'), false)
})

test('keeps BRIEF.md as the fixed brief document', async (t) => {
  const { specs } = await fixture(t)
  const brief = await readFeatureDoc(specs, '999-sdd-workbench', 'brief')
  assert.equal(brief.path, 'BRIEF.md')
  assert.match(await readFile(join(specs, '999-sdd-workbench', 'BRIEF.md'), 'utf8'), /SDD 工作台/)
})
