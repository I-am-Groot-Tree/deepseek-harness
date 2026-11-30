/** Register the SDD main panel, navigation entry and their localized text. */
const { WorkbenchPage } = require('./workbench.cjs')
const { NavIcon } = require('./icon.cjs')
const en = require('../../locale/en.json').ui
/** @type {Record<keyof typeof en, string>} */
const zh = require('../../locale/zh.json').ui

const NS = 'sddWorkbench'
module.exports = {
  inject: ['slots', 'locale'],
  /** @param {object} ctx - Client context with the slot and locale registries. */
  apply(ctx) {
    ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'SDD workbench translations')
    const t = ctx.locale.bind(NS)
    ctx.slots.inject('main', () => ctx.slots.register({
      name: 'main', key: 'sdd-workbench', locale: NS,
    }, WorkbenchPage))
    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist', id: 'sdd-workbench', order: 30, locale: NS,
      label: () => t('title'),
    }, NavIcon))
  },
}
