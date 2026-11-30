/**
 * Read-only access to a my-ai-infra `mai-specs/` workspace.
 *
 * Every exported read takes a feature directory name and a fixed document key;
 * callers never supply a file path. Path containment and symlink rejection are
 * part of the read operation, not a separate validation step.
 */

import { lstat, readdir, readFile, realpath } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'

/** Document keys the workbench can display, in tab order. */
export const DOC_KEYS = ['brief', 'prd', 'design', 'testPlan', 'designReview', 'codeReview']

/** Default artifact paths, matching `my-create-feature/template/FEATURE_LAYOUT.json`. */
export const DEFAULT_DOC_PATHS = {
  brief: 'BRIEF.md',
  prd: 'spec/PRD.md',
  design: 'design/TECH_DESIGN.md',
  testPlan: 'test/TEST_PLAN.md',
  designReview: 'review/design_review.md',
  codeReview: 'review/code_review.md',
}

/** Largest document the workbench will return. */
export const MAX_DOC_BYTES = 1024 * 1024

const FEATURE_NAME = /^\d{3}-[a-z0-9][a-z0-9-]*$/
const LAYOUT_IDS = {
  prd: 'prd',
  design: 'design',
  'test-plan': 'testPlan',
  'design-review': 'designReview',
  'code-review': 'codeReview',
}

/** Structured failure mapped to an HTTP status and JSON error body. */
export class SddError extends Error {
  /**
   * @param {number} status - HTTP status the route should send.
   * @param {string} code - Stable machine-readable failure code.
   * @param {string} message - Human-readable explanation.
   */
  constructor(status, code, message) {
    super(message)
    this.name = 'SddError'
    this.status = status
    this.code = code
  }
}

/**
 * @param {unknown} error - Failure thrown by a read operation.
 * @returns {{ status: number, code: string, message: string }} HTTP-safe payload.
 */
export function toErrorPayload(error) {
  if (error instanceof SddError) {
    return { status: error.status, code: error.code, message: error.message }
  }
  return { status: 500, code: 'internal-error', message: '读取 SDD 文档失败' }
}

/**
 * List the features of one workspace without touching any file outside `mai-specs/`.
 *
 * @param {string} workspaceRoot - Absolute workspace directory.
 * @returns {Promise<object>} Feature summaries, the resolved specs root, and layout source.
 */
export async function listFeatures(workspaceRoot) {
  const specsRoot = join(workspaceRoot, 'mai-specs')
  let entries
  try {
    entries = await readdir(specsRoot, { withFileTypes: true })
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return {
        root: workspaceRoot,
        specsRoot,
        features: [],
        layout: 'default',
        layoutWarning: '当前工作区没有 mai-specs/ 目录',
      }
    }
    throw error
  }

  const layout = await loadLayout(specsRoot)
  const features = []
  for (const entry of entries) {
    if (!entry.isDirectory() || !FEATURE_NAME.test(entry.name)) continue
    const feature = await readFeatureSummary(specsRoot, entry.name, layout.paths)
    if (feature !== undefined) features.push(feature)
  }
  features.sort((left, right) => Number(right.id) - Number(left.id) || left.name.localeCompare(right.name))
  return {
    root: workspaceRoot,
    specsRoot,
    features,
    layout: layout.source,
    ...(layout.warning === undefined ? {} : { layoutWarning: layout.warning }),
  }
}

/**
 * Read one registered document of one feature.
 *
 * @param {string} specsRoot - Absolute `mai-specs/` directory.
 * @param {string} featureName - `NNN-slug` directory name.
 * @param {string} docKey - One of {@link DOC_KEYS}.
 * @returns {Promise<{ feature: string, doc: string, path: string, content: string, mtime: string, bytes: number }>}
 */
export async function readFeatureDoc(specsRoot, featureName, docKey) {
  assertFeatureName(featureName)
  const layout = await loadLayout(specsRoot)
  const relativePath = layout.paths[docKey]
  if (relativePath === undefined) {
    throw new SddError(400, 'unknown-doc', `未知文档键：${docKey}`)
  }

  const featureDir = join(specsRoot, featureName)
  const featureInfo = await lstat(featureDir).catch((error) => {
    if (error?.code === 'ENOENT') throw new SddError(404, 'feature-not-found', `Feature 不存在：${featureName}`)
    throw error
  })
  if (!featureInfo.isDirectory() || featureInfo.isSymbolicLink()) {
    throw new SddError(404, 'feature-not-found', `Feature 目录不可读取：${featureName}`)
  }

  const target = resolve(featureDir, relativePath)
  if (!isInside(featureDir, target)) {
    throw new SddError(400, 'invalid-path', '文档路径超出 Feature 目录')
  }
  const info = await lstat(target).catch((error) => {
    if (error?.code === 'ENOENT') throw new SddError(404, 'doc-not-generated', '文档尚未生成')
    throw error
  })
  if (!info.isFile() || info.isSymbolicLink()) {
    throw new SddError(404, 'doc-not-generated', '文档不是普通文件')
  }
  if (info.size > MAX_DOC_BYTES) {
    throw new SddError(413, 'doc-too-large', `文档超过 ${MAX_DOC_BYTES} 字节`)
  }

  const realFeatureDir = await realpath(featureDir)
  const realTarget = await realpath(target)
  if (!isInside(realFeatureDir, realTarget)) {
    throw new SddError(400, 'invalid-path', '文档真实路径超出 Feature 目录')
  }

  const content = await readFile(realTarget, 'utf8').catch((error) => {
    if (error?.code === 'ENOENT') throw new SddError(404, 'doc-not-generated', '文档尚未生成')
    throw error
  })
  return {
    feature: featureName,
    doc: docKey,
    path: relativePath,
    content,
    mtime: info.mtime.toISOString(),
    bytes: info.size,
  }
}

/**
 * @param {string} specsRoot - Absolute `mai-specs/` directory.
 * @param {string} name - Directory name.
 * @param {Record<string, string>} paths - Active document path table.
 * @returns {Promise<object | undefined>} Summary, or undefined when BRIEF.md is unreadable.
 */
async function readFeatureSummary(specsRoot, name, paths) {
  const featureDir = join(specsRoot, name)
  let brief
  try {
    brief = await readFile(join(featureDir, 'BRIEF.md'), 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') return undefined
    return undefined
  }
  const docs = {}
  for (const key of DOC_KEYS) {
    docs[key] = await isRegularFile(join(featureDir, paths[key]))
  }
  return {
    name,
    id: name.slice(0, 3),
    slug: name.slice(4),
    title: readTitle(brief, name.slice(4)),
    phase: readTableValue(brief, 'Phase') || '未标注',
    profile: readTableValue(brief, 'Profile') || '未标注',
    priority: readTableValue(brief, '优先级') || '未标注',
    owner: readTableValue(brief, '负责人') || '未标注',
    summary: readSectionLine(brief, '一句话描述'),
    docs,
  }
}

/**
 * @param {string} specsRoot - Absolute `mai-specs/` directory.
 * @returns {Promise<{ paths: Record<string, string>, source: 'project' | 'default', warning?: string }>}
 */
async function loadLayout(specsRoot) {
  const paths = { ...DEFAULT_DOC_PATHS }
  let raw
  try {
    raw = await readFile(join(specsRoot, 'FEATURE_LAYOUT.json'), 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') return { paths, source: 'default' }
    return { paths, source: 'default', warning: `FEATURE_LAYOUT.json 读取失败，已回退默认路径：${error.message}` }
  }
  try {
    const parsed = JSON.parse(raw)
    if (parsed?.version !== 1 || !Array.isArray(parsed.artifacts)) {
      throw new Error('version 必须为 1 且 artifacts 必须是数组')
    }
    for (const artifact of parsed.artifacts) {
      const key = LAYOUT_IDS[artifact?.id]
      if (key === undefined) continue
      const path = artifact?.path
      if (typeof path !== 'string' || path === '' || path.startsWith('/') || path.includes('..')) {
        throw new Error(`artifact ${artifact?.id} 的 path 不合法`)
      }
      paths[key] = path
    }
    return { paths, source: 'project' }
  } catch (error) {
    return { paths, source: 'default', warning: `FEATURE_LAYOUT.json 无法使用，已回退默认路径：${error.message}` }
  }
}

/**
 * @param {string} spec - Feature directory name.
 * @returns {void}
 */
function assertFeatureName(spec) {
  if (!FEATURE_NAME.test(spec)) {
    throw new SddError(400, 'invalid-feature', 'Feature 名必须是 NNN-slug')
  }
}

/**
 * @param {string} parent - Directory that must contain the target.
 * @param {string} target - Resolved candidate path.
 * @returns {boolean} Whether target is strictly inside parent.
 */
function isInside(parent, target) {
  return target.startsWith(parent + sep)
}

/**
 * @param {string} path - Candidate file.
 * @returns {Promise<boolean>} Whether path is a regular, non-symlink file.
 */
async function isRegularFile(path) {
  try {
    const info = await lstat(path)
    return info.isFile() && !info.isSymbolicLink()
  } catch {
    return false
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
