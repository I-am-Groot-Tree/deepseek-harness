/** Keyless Web coverage of workspace selection, effective artifact paths and stage commands. */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser, type Page } from 'playwright'
import { expect, it } from 'vitest'
import { captureStableAria, compareOrRefreshGolden, launchWebScaffold, webSnapshotMode } from './scaffold.ts'
import { openSettings } from './support.ts'

const plugin = fileURLToPath(new URL('../../../plugins/sdd-workbench/', import.meta.url))
const expected = fileURLToPath(new URL('./expected/sdd-workbench/requirements.expected.md', import.meta.url))
const mode = webSnapshotMode()
const evidenceDir = process.env.SDD_EVIDENCE_DIR

async function selectWorkspace(page: Page, title: string): Promise<void> {
  // An expanded row's accessible name also includes its session rows, so locate it from its title.
  const row = page.getByText(title, { exact: true }).first().locator('xpath=ancestor::*[@role="treeitem"][1]')
  await row.waitFor()
  if (await row.getAttribute('aria-expanded') !== 'true') await row.click()
  await row.hover()
  await page.getByRole('button', { name: 'New session in ' + title, exact: true }).click()
  await page.getByRole('button', { name: 'Choose workspace', exact: true }).filter({ hasText: title }).waitFor()
}

it.skipIf(mode === 'record')('opens selected workspace documents and updates stage commands under a public mount', async () => {
  const scaffold = await launchWebScaffold({
    publicMount: { prefix: '/tools/dsh/' },
    profile: { packages: [{ dir: plugin, enabled: true }] },
  })
  let browser: Browser | undefined
  try {
    const project = join(scaffold.workspaceCwd, 'project')
    const specs = join(project, 'mai-specs')
    const feature = join(specs, '001-example')
    await mkdir(join(feature, 'requirements'), { recursive: true })
    await writeFile(join(specs, 'FEATURE_LAYOUT.json'), JSON.stringify({
      version: 1, artifacts: [{ id: 'prd', path: 'requirements/overview.md' }, { id: 'design', path: 'architecture/solution.md' }],
    }))
    await writeFile(join(feature, 'BRIEF.md'), '# 001: Example\n\n[Open requirements](requirements/overview.md)\n')
    await writeFile(join(feature, 'requirements/overview.md'), '# Requirements overview\n')

    const empty = join(scaffold.workspaceCwd, 'empty')
    await mkdir(empty)
    const first = await scaffold.ctx.workspaceRegistry.create(project, 'Project specifications')
    const second = await scaffold.ctx.workspaceRegistry.create(empty, 'Empty project')
    browser = await chromium.launch()
    const page = await browser.newPage({ locale: 'en-US', colorScheme: 'dark', viewport: { width: 1440, height: 900 } })
    const requests: URL[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.pathname.includes('/sdd-workbench/')) requests.push(url)
    })
    await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
    await selectWorkspace(page, first.title)
    await page.getByRole('button', { name: 'SDD workbench', exact: true }).click()
    await page.getByRole('link', { name: 'Open requirements' }).click()
    await page.getByRole('heading', { name: 'Requirements overview' }).waitFor()
    await compareOrRefreshGolden(expected, await captureStableAria(page, '.sddwb-root', scaffold.workspaceCwd), mode)
    const stage = page.getByRole('combobox', { name: 'Select a stage command' })
    expect(await stage.inputValue()).toBe('my-create-design')
    const copy = page.getByRole('button', { name: 'Copy command' })
    const colors = () => copy.evaluate((element) => {
      const style = getComputedStyle(element)
      const luminance = (rgb: string): number => {
        const channels = rgb.match(/\d+/g)!.map((value) => {
          const x = Number(value) / 255
          return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
      }
      const foreground = luminance(style.color)
      const fill = luminance(style.backgroundColor)
      return { fill, contrast: (Math.max(foreground, fill) + 0.05) / (Math.min(foreground, fill) + 0.05) }
    })
    const dark = await colors()
    expect(dark.contrast).toBeGreaterThanOrEqual(4.5)
    await page.emulateMedia({ colorScheme: 'light' })
    await expect.poll(async () => (await colors()).fill, { timeout: 10_000 }).not.toBe(dark.fill)
    expect((await colors()).contrast).toBeGreaterThanOrEqual(4.5)

    await page.getByRole('tab', { name: 'Technical design' }).click()
    await page.getByText('architecture/solution.md', { exact: true }).waitFor()
    await mkdir(join(feature, 'architecture'))
    await writeFile(join(feature, 'architecture/solution.md'), '# First design\n')
    await page.getByRole('button', { name: 'Refresh', exact: true }).click()
    await page.getByRole('heading', { name: 'First design' }).waitFor()
    expect(await stage.inputValue()).toBe('my-review-design')
    await stage.selectOption('my-review-code')
    await writeFile(join(feature, 'architecture/solution.md'), '# Updated design\n')
    await page.getByRole('button', { name: 'Refresh', exact: true }).click()
    await page.getByRole('heading', { name: 'Updated design' }).waitFor()
    expect(await stage.inputValue()).toBe('my-review-code')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(scaffold.baseUrl).origin })
    await copy.click()
    await page.getByRole('button', { name: 'Copied', exact: true }).waitFor()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('/my-review-code 001-example')
    if (evidenceDir !== undefined) {
      await mkdir(evidenceDir, { recursive: true })
      await page.screenshot({ path: join(evidenceDir, 'sdd-workbench-feature.png'), fullPage: true })
    }

    await selectWorkspace(page, second.title)
    await page.getByRole('button', { name: 'SDD workbench', exact: true }).click()
    await page.getByText('This workspace has no features to display.').waitFor()
    expect(await page.locator('.sddwb-state code').innerText()).toBe(join(scaffold.workspaceCwd, 'empty', 'mai-specs'))
    expect(new Set(requests.map(url => url.searchParams.get('workspaceId')))).toEqual(new Set([first.id, second.id]))
    expect(requests.every(url => url.pathname.startsWith('/tools/dsh/') && url.searchParams.has('workspaceId'))).toBe(true)
    if (evidenceDir !== undefined) {
      await mkdir(evidenceDir, { recursive: true })
      await page.screenshot({ path: join(evidenceDir, 'sdd-workbench-empty.png'), fullPage: true })
    }

    await openSettings(page, 'en')
    await page.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'English' }).click()
    await page.getByRole('menuitem', { name: '中文' }).click()
    await page.getByRole('dialog', { name: '设置' }).waitFor()
    await page.keyboard.press('Escape')
    await page.getByRole('heading', { name: 'SDD 工作台' }).waitFor()
    await page.route('**/sdd-workbench/features?*', route => route.fulfill({ status: 503 }), { times: 1 })
    await page.getByRole('button', { name: '刷新', exact: true }).click()
    await page.getByText('请求失败（HTTP 503）。', { exact: true }).waitFor()
    if (evidenceDir !== undefined) {
      await page.screenshot({ path: join(evidenceDir, 'sdd-workbench-error.png'), fullPage: true })
    }
    await page.getByRole('button', { name: '重试', exact: true }).click()
    await page.getByText('当前工作区没有可展示的 Feature。').waitFor()
    if (evidenceDir !== undefined) {
      await page.screenshot({ path: join(evidenceDir, 'sdd-workbench-recovered.png'), fullPage: true })
    }
  } finally {
    try { await browser?.close() } finally { await scaffold.close() }
  }
})
