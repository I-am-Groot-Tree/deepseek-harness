/** Register the SDD main panel, navigation entry and their localized text. */
import enLocale from '../../locale/en.json'
import zhLocale from '../../locale/zh.json'
import { NavIcon } from './icon.js'
import { WorkbenchPage } from './workbench.js'

const en = enLocale.ui
/** @type {Record<keyof typeof en, string>} */
const zh = zhLocale.ui

const NS = 'sddWorkbench'
/** Client services the panel and sidebar entry require. */
export const inject = ['slots', 'locale']

/** @param {object} ctx - Client context with the slot and locale registries. */
export function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'SDD workbench translations')
  const t = ctx.locale.bind(NS)
  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main', key: 'sdd-workbench', locale: NS,
  }, WorkbenchPage))
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: 'sdd-workbench', order: 30, locale: NS,
    label: () => t('title'),
  }, NavIcon))
}
