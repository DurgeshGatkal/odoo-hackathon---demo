import { expect, test as base, type Page } from '@playwright/test'

/** Every test fails if the browser reports an error. */
export const test = base.extend<{ noErrors: void }>({
  noErrors: [async ({ page }, use) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    await use()
    expect(errors).toEqual([])
  }, { auto: true }],
})
export { expect }

export async function loginAs(page: Page, who: 'student' | 'student2' | 'staff' | 'admin') {
  await page.goto('/login')
  await page.getByLabel('Email').fill(`${who}@campusfix.test`)
  await page.getByLabel('Password').fill('campusfix-demo')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL(/\/app\//)
}
export async function logout(page: Page) {
  await page.getByRole('button', { name: 'Log out' }).click()
  await expect(page).toHaveURL(/\/login$/)
}
export async function report(page: Page, subject: string) {
  await page.goto('/app/complaints/new')
  await page.getByLabel('What is wrong?').fill(subject)
  await page.getByLabel('Category').selectOption({ label: 'Water' })
  await page.getByLabel('Where is it?').fill('Hostel B')
  await page.getByLabel('Details').fill('Line one\nLine two <b>not bold</b>')
  await page.getByText('High').click()
  await page.getByRole('button', { name: 'Send complaint' }).click()
  await expect(page.getByRole('heading', { level: 1, name: subject })).toBeVisible()
  return new URL(page.url()).pathname
}
