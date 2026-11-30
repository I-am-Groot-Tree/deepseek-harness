import assert from 'node:assert/strict'
import test from 'node:test'

import { suggestStage } from '../src/client/styles.js'

test('suggests each creation stage from the first missing artifact', () => {
  assert.equal(suggestStage({}), 'my-create-prd')
  assert.equal(suggestStage({ prd: true }), 'my-create-design')
  assert.equal(suggestStage({ prd: true, design: true }), 'my-review-design')
  assert.equal(suggestStage({ prd: true, design: true, designReview: true }), 'my-create-test-plan')
  assert.equal(suggestStage({ prd: true, design: true, designReview: true, testPlan: true }), 'my-implement-code')
})

test('suggests a code review, not the full workflow, once every artifact exists', () => {
  const docs = { brief: true, prd: true, design: true, designReview: true, testPlan: true, codeReview: true }
  assert.equal(suggestStage(docs), 'my-review-code')
})
