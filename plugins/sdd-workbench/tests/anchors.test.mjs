import assert from 'node:assert/strict'
import test from 'node:test'

import { headingId, slugify } from '../src/client/anchors.js'

test('slugs headings like GitHub anchors, keeping non-Latin letters', () => {
  assert.equal(slugify('Goals and scope'), 'goals-and-scope')
  assert.equal(slugify('**Bold** `code`: done!'), 'bold-code-done')
  assert.equal(slugify('2.3 技术方案'), '23-技术方案')
})

test('prefixes heading IDs so they cannot collide with page elements', () => {
  assert.equal(headingId('goals'), 'sddwb-h-goals')
})
