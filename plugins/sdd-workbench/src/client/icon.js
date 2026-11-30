/** Sidebar glyph for the workbench entry. */

const React = require('react')

/**
 * @param {{ size?: number }} props - The sidebar's icon size claim.
 * @returns {React.ReactElement} A decorative document-with-lines glyph.
 */
function NavIcon({ size = 20 }) {
  return React.createElement('svg', {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    'aria-hidden': true,
    focusable: false,
  },
  React.createElement('path', {
    d: 'M6 3.75h8.25L18 7.5v12.75H6z',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinejoin: 'round',
  }),
  React.createElement('path', {
    d: 'M14.25 3.75V7.5H18',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinejoin: 'round',
  }),
  React.createElement('path', {
    d: 'M9 11.25h6M9 14.25h6M9 17.25h3.5',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
  }))
}

module.exports = { NavIcon }
