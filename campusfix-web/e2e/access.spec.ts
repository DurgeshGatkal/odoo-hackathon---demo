import { expect, loginAs, logout, report, test } from './helpers'

test('people only see what their role allows', async ({ page }) => {
  await loginAs(page, 'student')
  const url = await report(page, `Private report ${Date.now()}`)
  await logout(page)

  for (const who of ['student2', 'staff'] as const) {
    await loginAs(page, who)
    await page.goto(url)
    await expect(page.getByRole('heading', { name: 'This page isn’t available' })).toBeVisible()
    for (const path of ['/app/dashboard', '/app/categories', '/app/complaints/abc', '/app/nope']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: 'This page isn’t available' })).toBeVisible()
    }
    await page.goto('/app')
    await logout(page)
  }
})

test('Odoo refuses forbidden calls even without the interface', async ({ page }) => {
  await loginAs(page, 'student')
  const id = Number((await report(page, `Guarded ${Date.now()}`)).split('/').pop())
  const attempt = (method: string, args: unknown[]) => page.evaluate(async ([method, args]) => {
    const r = await fetch('/web/dataset/call_kw', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', params: { model: 'campusfix.complaint', method, args, kwargs: {} } }) })
    return (await r.json()).error?.data?.name
  }, [method, args] as const)
  expect(await attempt('write', [[id], { state: 'resolved' }])).toBe('odoo.exceptions.AccessError')
  expect(await attempt('action_assign', [[id]])).toBe('odoo.exceptions.AccessError')
  expect(await attempt('action_start', [[id]])).toBe('odoo.exceptions.AccessError')
  expect(await attempt('unlink', [[id]])).toBe('odoo.exceptions.AccessError')
})

test('login works even while the first session check is stuck', async ({ page }) => {
  await page.route('**/campusfix/api/stats', async (route) => {
    await new Promise((done) => setTimeout(done, 4000))
    await route.fulfill({ status: 503 }).catch(() => {})
  }, { times: 1 })
  await loginAs(page, 'student')
  await expect(page.getByRole('heading', { name: 'My complaints' })).toBeVisible()
})

test('login problems and ended sessions', async ({ page, context }) => {
  await page.goto('/app/complaints?state=new')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('Email').fill('student@campusfix.test')
  await page.getByLabel('Password').fill('wrong')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('alert')).toHaveText('Wrong email or password.')
  await page.getByLabel('Password').fill('campusfix-demo')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL(/\/app\/complaints\?state=new$/)
  await context.clearCookies()
  await page.getByRole('button', { name: 'Resolved' }).click()
  await expect(page).toHaveURL(/\/login$/)
})
