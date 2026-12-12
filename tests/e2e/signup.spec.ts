import { test, expect } from '@playwright/test'
import { mockBackend } from './fixtures'

test.beforeEach(async ({ page }) => {
  await mockBackend(page, { signedIn: false })
})

for (const width of [375, 1440]) {
  test('learner signup opens directly at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: width < 768 ? 812 : 1024 })
    await page.goto('/signup')
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
    await expect(page.getByLabel('Full name', { exact: true })).toBeVisible()
    await expect(page.getByRole('radio')).toHaveCount(0)
    await expect(page.locator('.auth-role')).toHaveCount(0)
    await page.getByLabel('Full name', { exact: true }).fill('Test Learner')
    await page.getByLabel('Email', { exact: true }).fill('learner@example.test')
    await page.getByLabel('Password', { exact: true }).fill('TestPass123')
    await page.getByRole('button', { name: 'Create account', exact: true }).click()
    await expect(page.getByRole('alert')).toContainText('Accept the Terms')
    await page.getByRole('checkbox').check()
    await expect(page.getByText('Accept the Terms and Privacy Policy to continue.')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('link', { name: 'Log in', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
    await page.getByRole('link', { name: 'Create an account', exact: true }).click()
    await expect(page).toHaveURL(/\/signup$/)
  })
}
test('legacy learner links open signup and removed institutional routes are unavailable', async ({ page }) => {
  for (const path of ['/user-type', '/signup/learner']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/signup$/)
  }
  for (const path of ['/institution-signup', '/admin/dashboard']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
    await expect(page.getByLabel('Institution name')).toHaveCount(0)
  }
})
