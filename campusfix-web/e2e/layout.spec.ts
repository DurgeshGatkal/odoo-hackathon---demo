import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, loginAs, test } from './helpers'

const SHOTS = process.env.E2E_SHOTS

async function check(page: Page, name: string) {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(900) // let the entrance animations end
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect.soft(overflow, `${name} scrolls sideways`).toBe(0)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes[0].html}`), name).toEqual([])
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
}

for (const [size, width, height] of [['phone', 360, 740], ['laptop', 1366, 768]] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`${size} ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme: theme })
      const at = (name: string) => check(page, `${size}-${theme}-${name}`)
      await page.goto('/')
      await page.getByText('Staff write down').scrollIntoViewIfNeeded()
      await at('landing')
      await page.goto('/login')
      await at('login')
      await loginAs(page, 'admin')
      await expect(page.getByRole('heading', { name: 'Complaints by category' })).toBeVisible()
      await at('dashboard')
      await page.goto('/app/complaints')
      await expect(page.getByText(/\d+ complaints?$/)).toBeVisible()
      await at('list')
      await page.goto('/app/complaints/new')
      await at('new')
      await page.goto('/app/categories')
      await at('categories')
      await page.goto('/app/complaints/1')
      await expect(page.getByRole('heading', { name: 'Fan not working' })).toBeVisible()
      await at('detail')
    })
  }
}
