/** Heading anchor IDs shared by the Markdown renderer and the document link handler. */

/** Prefix that keeps heading anchors from colliding with element IDs elsewhere on the page. */
const HEADING_ID_PREFIX = 'sddwb-h-'

/**
 * @param {string} text - Raw heading text.
 * @returns {string} GitHub-style anchor slug.
 */
function slugify(text) {
  return text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-')
}

/**
 * @param {string} fragment - Decoded `#fragment` text from a document link.
 * @returns {string} Element ID of the heading that fragment names.
 */
function headingId(fragment) {
  return HEADING_ID_PREFIX + fragment
}

export { headingId, slugify }
