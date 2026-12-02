import { test, expect } from '@playwright/test'
import { mockBackend } from './fixtures'

for (const width of [375, 1440]) {
  test(`two-step onboarding saves only learner fields at ${width}px`, async ({ page }) => {
    const backend = await mockBackend(page)
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/onboarding')
    await expect(page.getByRole('heading', { name: 'Tell us about you' })).toBeVisible()
    await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('Munachi David')
    await page.getByLabel('Headline', { exact: true }).fill('Frontend Engineer')
    await page.getByLabel('Location (optional)').fill('Lagos')
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Add your skills' })).toBeVisible()
    await page.getByLabel('Search skills').fill('React')
    await page.getByLabel('Search skills').press('Enter')
    await expect(page.getByRole('button', { name: 'Remove React', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Docker', exact: true }).click()
    await page.getByRole('button', { name: 'Remove Docker', exact: true }).click()
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(page.getByLabel('Headline', { exact: true })).toHaveValue('Frontend Engineer')
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('button', { name: 'Go to my dashboard', exact: true }).click()
    await expect(page).toHaveURL(/\/app\/dashboard$/)
    const save = backend.writes.find(write => write.path === '/api/learner/profile')
    expect(save?.body).toEqual({ headline: 'Frontend Engineer', location: 'Lagos', skills: ['React'] })
    expect(save?.authorization).toBe('Bearer test-only-session')
  })
}

test('failed onboarding save keeps the entered details and allows a retry', async ({ page }) => {
  await mockBackend(page)
  let fail = true
  await page.route('**/api/learner/profile', route => route.request().method() === 'PATCH'
    ? route.fulfill(fail ? { status: 503, json: { message: 'Please try again.' } } : { json: { profile: route.request().postDataJSON() } })
    : route.fallback())
  await page.goto('/onboarding')
  await page.getByLabel('Headline', { exact: true }).fill('Developer')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByRole('button', { name: 'Docker', exact: true }).click()
  await page.getByRole('button', { name: 'Go to my dashboard', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Please try again.')
  await expect(page.getByRole('button', { name: 'Remove Docker', exact: true })).toBeVisible()
  fail = false
  await page.getByRole('button', { name: 'Go to my dashboard', exact: true }).click()
  await expect(page).toHaveURL(/\/app\/dashboard$/)
})
