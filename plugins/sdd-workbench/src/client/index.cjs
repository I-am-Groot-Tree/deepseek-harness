/** Client half of the SDD workbench: registers the global panel and its sidebar entry. */

const { WorkbenchPage } = require('./workbench.cjs')
const { NavIcon } = require('./icon.cjs')

module.exports = {
  inject: ['slots'],
  /**
   * @param {object} ctx - Client context with the slot registry.
   * @returns {void}
   */
  apply(ctx) {
    ctx.slots.inject('main', () => ctx.slots.register({
      name: 'main',
      key: 'sdd-workbench',
    }, WorkbenchPage))
    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist',
      id: 'sdd-workbench',
      order: 30,
      label: 'SDD 工作台',
    }, NavIcon))
  },
}
