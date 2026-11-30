/** Render untrusted local Markdown to sanitized HTML for the workbench document pane. */

const { marked } = require('marked')
const createDOMPurify = require('dompurify')

const purifier = typeof createDOMPurify === 'function' && typeof createDOMPurify.sanitize !== 'function'
  ? createDOMPurify(window)
  : createDOMPurify

marked.setOptions({ gfm: true, breaks: false })

/**
 * @param {string} source - Markdown text read from a registered SDD artifact.
 * @returns {string} Sanitized HTML safe to place in the document pane.
 */
function renderMarkdown(source) {
  return purifier.sanitize(marked.parse(source))
}

module.exports = { renderMarkdown }
