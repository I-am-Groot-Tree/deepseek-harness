/** Workspace-relative, bounded reads for the SDD workbench. */
import { constants } from 'node:fs'
import { lstat, open, readdir, realpath } from 'node:fs/promises'
import { dirname, join, posix, relative, win32 } from 'node:path'

/** Registered artifact keys and default paths relative to a Feature. */
export const DEFAULT_DOC_PATHS = Object.freeze({
  brief: 'BRIEF.md',
  prd: 'spec/PRD.md',
  design: 'design/TECH_DESIGN.md',
  testPlan: 'test/TEST_PLAN.md',
  designReview: 'review/design_review.md',
  codeReview: 'review/code_review.md',
})
/** Document keys accepted by the Host. */
export const DOC_KEYS = Object.freeze(Object.keys(DEFAULT_DOC_PATHS))
/** Default maximum UTF-8 input bytes for a layout, summary or document; the plugin `Config` resolves the effective limit. */
export const DEFAULT_MAX_DOC_BYTES = 1024 * 1024

const FEATURE_NAME = /^\d{3}-[a-z0-9][a-z0-9-]*$/
const LAYOUT_IDS = { prd: 'prd', design: 'design', 'test-plan': 'testPlan', 'design-review': 'designReview', 'code-review': 'codeReview' }

/** Failure exposed to clients by its stable code and HTTP status. */
export class SddError extends Error {
  /**
   * @param {number} status - HTTP response status.
   * @param {string} code - Machine-readable error.
   * @param {string} message - Diagnostic for API clients.
   */
  constructor(status, code, message) {
    super(message)
    this.name = 'SddError'
    this.status = status
    this.code = code
  }
}

/**
 * @param {unknown} error - Failure raised by a read operation.
 * @returns {{ status: number, code: string, message: string }} HTTP-safe error.
 */
export function toErrorPayload(error) {
  if (error instanceof SddError) return { status: error.status, code: error.code, message: error.message }
  return { status: 500, code: 'internal-error', message: 'Unable to read workspace documents.' }
}

function missing(error) {
  return error?.code === 'ENOENT' || error?.code === 'ENOTDIR'
}

function permissionDenied(error) {
  return error?.code === 'EACCES' || error?.code === 'EPERM'
}

function unavailable() {
  return new SddError(404, 'doc-not-generated', 'The document is unavailable.')
}

function invalidPath() {
  return new SddError(400, 'invalid-path', 'The path must remain inside the registered workspace without symbolic links.')
}

function tooLarge(maxDocBytes) {
  return new SddError(413, 'doc-too-large', `The file exceeds the ${maxDocBytes}-byte limit.`)
}

/**
 * Reject a path that resolves through a symbolic link. All callers construct the expected path
 * below the registry's canonical workspace root. On a case-insensitive volume `realpath` returns
 * the stored spelling, so a case-only difference is accepted after checking that no component of
 * the path is a link.
 */
async function checkLocation(path) {
  const real = await realpath(path)
  if (relative(path, real) === '') return
  if (real.length !== path.length || real.toLowerCase() !== path.toLowerCase()) throw invalidPath()
  for (let current = path, parent = dirname(path); ; current = parent, parent = dirname(parent)) {
    if ((await lstat(current)).isSymbolicLink()) throw invalidPath()
    if (parent === current) return
  }
}

async function checkDirectory(path) {
  if (!(await lstat(path)).isDirectory()) throw invalidPath()
  await checkLocation(path)
}

async function specsDirectory(workspaceRoot) {
  try {
    await checkDirectory(workspaceRoot)
  } catch (error) {
    if (missing(error)) throw new SddError(404, 'workspace-unavailable', 'The workspace directory is unavailable.')
    throw error
  }
  return join(workspaceRoot, 'mai-specs')
}

async function fileEntry(path) {
  const info = await lstat(path, { bigint: true })
  if (!info.isFile()) throw unavailable()
  await checkLocation(path)
  return info
}

/** Read and measure the same open file; one extra byte detects growth without an unbounded read. */
async function readText(path, maxDocBytes) {
  const before = await fileEntry(path)
  const file = await open(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
  try {
    const info = await file.stat({ bigint: true })
    await checkLocation(path)
    const current = await lstat(path, { bigint: true })
    if (!info.isFile() || before.dev !== info.dev || before.ino !== info.ino ||
      current.dev !== info.dev || current.ino !== info.ino) throw invalidPath()
    if (info.size > BigInt(maxDocBytes)) throw tooLarge(maxDocBytes)
    const buffer = Buffer.alloc(Number(info.size) + 1)
    let bytes = 0
    while (bytes < buffer.length) {
      const read = await file.read(buffer, bytes, buffer.length - bytes, null)
      if (read.bytesRead === 0) break
      bytes += read.bytesRead
    }
    const after = await file.stat({ bigint: true })
    if (bytes > maxDocBytes || after.size > BigInt(maxDocBytes)) throw tooLarge(maxDocBytes)
    if (bytes !== Number(info.size) || after.size !== info.size || after.mtimeNs !== info.mtimeNs || after.ctimeNs !== info.ctimeNs) {
      throw new SddError(409, 'file-changed', 'The file changed while reading. Refresh to try again.')
    }
    return { content: buffer.toString('utf8', 0, bytes), bytes, mtime: info.mtime.toISOString() }
  } finally {
    await file.close()
  }
}

async function layoutFor(specsRoot, maxDocBytes) {
  const defaults = { paths: DEFAULT_DOC_PATHS, source: 'default' }
  try {
    const { content } = await readText(join(specsRoot, 'FEATURE_LAYOUT.json'), maxDocBytes)
    const layout = JSON.parse(content)
    if (layout?.version !== 1 || !Array.isArray(layout.artifacts)) throw new TypeError('Invalid layout')
    const paths = { ...DEFAULT_DOC_PATHS }
    for (const artifact of layout.artifacts) {
      if (!Object.hasOwn(LAYOUT_IDS, artifact?.id)) continue
      const path = artifact.path
      if (typeof path !== 'string' || !path || win32.parse(path).root || path.includes('\\') ||
        path.includes('\0') || path.split('/').includes('..') || posix.normalize(path) === '.' || path.endsWith('/')) {
        throw new TypeError('Invalid artifact path')
      }
      paths[LAYOUT_IDS[artifact.id]] = posix.normalize(path)
    }
    return { paths, source: 'project' }
  } catch (error) {
    if (missing(error)) return defaults
    if (error instanceof SddError || error instanceof SyntaxError || error instanceof TypeError ||
      permissionDenied(error) || error?.code === 'ELOOP') {
      return { ...defaults, warning: 'invalid-layout' }
    }
    throw error
  }
}

async function artifactExists(path) {
  try {
    await fileEntry(path)
    return true
  } catch (error) {
    if (missing(error) || permissionDenied(error) || error instanceof SddError) return false
    throw error
  }
}

async function readFeatureSummary(specsRoot, name, paths, maxDocBytes) {
  const dir = join(specsRoot, name)
  let brief
  try {
    await checkDirectory(dir)
    brief = (await readText(join(dir, paths.brief), maxDocBytes)).content
  } catch (error) {
    if (missing(error) || permissionDenied(error) || error instanceof SddError) return undefined
    throw error
  }
  const docs = { brief: true }
  for (const key of DOC_KEYS) {
    if (key !== 'brief') docs[key] = await artifactExists(join(dir, paths[key]))
  }
  return {
    name, id: name.slice(0, 3), slug: name.slice(4), title: readTitle(brief, name.slice(4)),
    phase: readTableValue(brief, 'Phase'), profile: readTableValue(brief, 'Profile'),
    priority: readTableValue(brief, '优先级'), owner: readTableValue(brief, '负责人'),
    summary: readSectionLine(brief, '一句话描述'), docs,
  }
}

/**
 * @param {string} workspaceRoot - Canonical directory supplied by the Workspace registry.
 * @param {{ maxDocBytes: number }} limits - Resolved read limits from the plugin `Config`.
 * @returns {Promise<object>} Feature summaries, names of Feature directories that failed to read,
 *   and the relative document paths used for this list.
 */
export async function listFeatures(workspaceRoot, { maxDocBytes }) {
  const specsRoot = await specsDirectory(workspaceRoot)
  let entries
  try {
    await checkDirectory(specsRoot)
    entries = await readdir(specsRoot, { withFileTypes: true })
    await checkDirectory(specsRoot)
  } catch (error) {
    if (!missing(error)) throw error
    return { root: workspaceRoot, specsRoot, features: [], unreadable: [], paths: DEFAULT_DOC_PATHS, layout: 'default', layoutWarning: 'missing-mai-specs' }
  }
  const layout = await layoutFor(specsRoot, maxDocBytes)
  const features = []
  const unreadable = []
  for (const entry of entries) {
    if (!entry.isDirectory() || !FEATURE_NAME.test(entry.name)) continue
    let feature
    try {
      feature = await readFeatureSummary(specsRoot, entry.name, layout.paths, maxDocBytes)
    } catch (featureReadFailed) {
      // One Feature's I/O failure is reported by name instead of failing the whole list.
      unreadable.push(entry.name)
      continue
    }
    if (feature) features.push(feature)
  }
  features.sort((left, right) => Number(right.id) - Number(left.id) || left.name.localeCompare(right.name))
  unreadable.sort()
  return {
    root: workspaceRoot, specsRoot, features, unreadable,
    paths: layout.paths, layout: layout.source, layoutWarning: layout.warning,
  }
}

/**
 * @param {string} workspaceRoot - Canonical directory supplied by the Workspace registry.
 * @param {string} featureName - Registered Feature directory name.
 * @param {string} docKey - One of the workbench's fixed document keys.
 * @param {{ maxDocBytes: number }} limits - Resolved read limits from the plugin `Config`.
 * @returns {Promise<object>} UTF-8 content, effective path, modification time and bytes read.
 */
export async function readFeatureDoc(workspaceRoot, featureName, docKey, { maxDocBytes }) {
  if (!FEATURE_NAME.test(featureName)) throw new SddError(400, 'invalid-feature', 'Invalid Feature name.')
  if (!DOC_KEYS.includes(docKey)) throw new SddError(400, 'unknown-doc', 'Unknown document key.')
  const specsRoot = await specsDirectory(workspaceRoot)
  const dir = join(specsRoot, featureName)
  try {
    await checkDirectory(specsRoot)
    await checkDirectory(dir)
  } catch (error) {
    if (missing(error)) throw new SddError(404, 'feature-not-found', 'Feature not found.')
    throw error
  }
  const layout = await layoutFor(specsRoot, maxDocBytes)
  const path = layout.paths[docKey]
  try {
    return { feature: featureName, doc: docKey, path, ...await readText(join(dir, path), maxDocBytes) }
  } catch (error) {
    if (missing(error)) throw unavailable()
    throw error
  }
}

/**
 * @param {string} content - BRIEF.md contents.
 * @param {string} fallback - Value used when no title is present.
 * @returns {string} Feature title.
 */
function readTitle(content, fallback) {
  const match = /^#\s+\d{3}:\s*(.+?)\s*$/m.exec(content)
  return match?.[1]?.trim() || fallback
}

/**
 * @param {string} content - BRIEF.md contents.
 * @param {string} label - Metadata table label.
 * @returns {string} Cell value, or an empty string.
 */
function readTableValue(content, label) {
  const pattern = new RegExp(`^\\|\\s*${escapeRegExp(label)}\\s*\\|\\s*([^|\\n]*?)\\s*\\|\\s*$`, 'm')
  return pattern.exec(content)?.[1]?.trim() ?? ''
}

/**
 * @param {string} content - BRIEF.md contents.
 * @param {string} heading - `##` heading text.
 * @returns {string} First non-empty body line under that heading.
 */
function readSectionLine(content, heading) {
  const lines = content.split(/\r?\n/)
  const start = lines.findIndex(line => line.trim() === `## ${heading}`)
  if (start < 0) return ''
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index].trim()
    if (line === '') continue
    if (line.startsWith('#')) return ''
    return line
  }
  return ''
}

/**
 * @param {string} value - Literal text.
 * @returns {string} Regex-escaped text.
 */
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
