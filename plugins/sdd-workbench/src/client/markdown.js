/** Render untrusted local Markdown to sanitized HTML for the workbench document pane. */

import createDOMPurify from 'dompurify'
import { Marked } from 'marked'
import { headingId, slugify } from './anchors.js'

const purifier = typeof createDOMPurify === 'function' && typeof createDOMPurify.sanitize !== 'function'
  ? createDOMPurify(window)
  : createDOMPurify

/**
 * @param {string} source - Markdown text read from a registered SDD artifact.
 * @returns {string} Sanitized HTML safe to place in the document pane.
 */
function renderMarkdown(source) {
  const used = new Map()
  const marked = new Marked({ gfm: true, breaks: false }, {
    renderer: {
      heading({ tokens, depth, text }) {
        const base = slugify(text)
        const count = used.get(base) ?? 0
        used.set(base, count + 1)
        const id = headingId(count === 0 ? base : base + '-' + count)
        return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>\n`
      },
    },
  })
  return purifier.sanitize(marked.parse(source))
}

export { renderMarkdown }
