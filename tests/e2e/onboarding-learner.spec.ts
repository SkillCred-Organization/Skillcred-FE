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
    expect(save?.body).toEqual({ headline: 'Frontend Engineer', location: 'Lagos' })
    expect(save?.authorization).toBe('Bearer test-only-session')
    expect(backend.writes.filter(write => write.path === '/api/skills/listed').map(write => write.body)).toEqual([{ name: 'React' }])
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


test('onboarding enforces 40 characters and retries partial skill saves without duplicates', async ({ page }) => {
  await mockBackend(page)
  const saved: string[] = ['Git']
  const posted: string[] = []
  let failed = false
  await page.route('**/api/skills/listed', route => {
    if (route.request().method() === 'POST') {
      const name = route.request().postDataJSON().name
      posted.push(name)
      if (name === 'Python' && !failed) { failed = true; return route.fulfill({ status: 503, json: { message: 'Please retry the skills save.' } }) }
      saved.push(name)
    }
    return route.fulfill({ json: { items: saved.map(name => ({ name, verified: false, testSkillId: null })) } })
  })
  await page.goto('/onboarding')
  await page.getByLabel('Headline', { exact: true }).fill('Developer')
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.getByLabel('Search skills').fill('a'.repeat(41))
  await page.getByLabel('Search skills').press('Enter')
  await expect(page.getByText('Use 40 characters or fewer for each skill.')).toBeVisible()
  for (const name of ['Git', 'React', 'Python']) {
    await page.getByLabel('Search skills').fill(name)
    await page.getByLabel('Search skills').press('Enter')
  }
  await page.getByRole('button', { name: 'Go to my dashboard', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Please retry the skills save.')
  await page.getByRole('button', { name: 'Go to my dashboard', exact: true }).click()
  await expect(page).toHaveURL(/\/app\/dashboard$/)
  expect(saved).toEqual(['Git', 'React', 'Python'])
  expect(posted).toEqual(['React', 'Python', 'Python'])
})

test('listed skills remain visible and only supported skills can start a test', async ({ page }) => {
  await mockBackend(page)
  await page.route('**/api/skills/listed', route => route.fulfill({ json: { items: [
    { name: 'TypeScript', verified: false, status: null, testSkillId: null, credentialUrl: null },
    { name: 'Node.js', verified: false, status: null, testSkillId: 'node-test', credentialUrl: null },
  ] } }))
  const calls: string[] = []
  await page.route('**/api/skills', route => { calls.push('add'); expect(route.request().postDataJSON()).toEqual({ skillId: 'node-test' }); return route.fulfill({ status: 201, json: {} }) })
  await page.route('**/api/skills/node-test/take-test', route => { calls.push('take'); expect(route.request().postData()).toBeNull(); return route.fulfill({ json: { url: 'https://vera.example.test/sitting' } }) })
  await page.route('https://vera.example.test/sitting', route => route.fulfill({ contentType: 'text/html', body: '<h1>Mock Vera</h1>' }))
  await page.goto('/app/skills')
  await expect(page.getByRole('listitem').filter({ hasText: 'TypeScript' }).getByRole('button', { name: 'Take test' })).toHaveCount(0)
  await page.getByRole('listitem').filter({ hasText: 'Node.js' }).getByRole('button', { name: 'Take test' }).click()
  await expect(page).toHaveURL('https://vera.example.test/sitting')
  expect(calls).toEqual(['add', 'take'])
})
