import { test, expect } from '@playwright/test'

const portfolio = {
  fullName: 'Lívia David', handle: 'livia-david', headline: 'Frontend Engineer', location: 'Lagos',
  tagline: 'Thoughtful, accessible websites', about: 'I build useful products for people.',
  cvUrl: 'https://cv.example.test/livia.pdf', email: null, contactEnabled: true, openToWork: true,
  links: [{ label: 'GitHub', url: 'https://github.com/example' }],
  projects: [
    { id: 'project-1', title: 'Weather app', summary: 'Local forecasts', featured: false },
    { id: 'project-2', title: 'Accessible shop', summary: 'A useful storefront', description: 'Built an accessible checkout.', featured: true,
      role: 'Developer', details: { techStack: 'React, TypeScript', problem: 'Checkout was difficult to use.', outcome: 'Clearer checkout steps.' },
      evidence: [{ label: 'Live demo', url: 'https://project.example.test' }, { label: 'Unsafe evidence', url: 'javascript:alert(1)' }],
      teammates: [{ name: 'Pat', role: 'Designer' }] },
    { id: 'private-draft', title: 'Private draft', status: 'draft' },
  ],
  skills: [
    { name: 'React', verified: true, tested: 'Vera', score: 850, percent: 85, passedAt: '2026-11-01', credentialUrl: 'https://credentials.example.test/react' },
    { name: 'HTML', verified: true, tested: 'SkillCred', score: null, percent: 90, passedAt: '2026-11-01', credentialUrl: null },
  ],
  certifications: [{ id: 'cert-1', title: 'Web accessibility', description: 'Completed a practical course.' }], achievements: [],
}

test.beforeEach(async ({ page }) => {
  await page.route(/https:\/\/.*(?:googletagmanager\.com|clarity\.ms)\//, route => route.abort())
})

for (const width of [375, 768, 1440]) {
  test(`public portfolio and CV link fit at ${width}px without login`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const authorizations: (string | undefined)[] = []
    await page.route('**/api/public/portfolios/livia-david', route => {
      authorizations.push(route.request().headers().authorization)
      return route.fulfill({ json: { portfolio } })
    })
    await page.goto('/p/livia-david')
    await expect(page.getByRole('heading', { name: portfolio.fullName })).toBeVisible()
    await expect(page.getByText(portfolio.tagline)).toBeVisible()
    await expect(page.getByText(portfolio.about)).toBeVisible()
    const cv = page.getByRole('link', { name: /Download CV/ })
    await expect(cv).toHaveAttribute('href', portfolio.cvUrl)
    await expect(cv).toHaveAttribute('target', '_blank')
    await expect(cv).toHaveAttribute('rel', 'noopener noreferrer')
    await expect(page.getByText('Open the CV, then use its download option.')).toBeVisible()
    await expect(page.getByRole('button', { name: /Contact Lívia/ })).toBeVisible()
    await expect(page.locator('.public-published-email')).toHaveCount(0)
    await expect(page.getByText('Vera · 850/1000')).toBeVisible()
    await expect(page.getByText('SkillCred · 90%')).toBeVisible()
    await expect(page.getByText('85%', { exact: false })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'View credential for React' })).toHaveAttribute('href', 'https://credentials.example.test/react')
    await expect(page.getByRole('link', { name: 'View credential for HTML' })).toHaveCount(0)
    await expect(page.locator('.public-case-card').first()).toContainText('Accessible shop')
    await expect(page.getByText('Private draft')).toHaveCount(0)
    await page.evaluate(() => document.fonts.ready)
    expect(await page.locator('.public-page').evaluate(el => getComputedStyle(el).fontFamily)).toContain('DM Sans')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(authorizations.length).toBeGreaterThan(0)
    expect(authorizations.every(value => value === undefined)).toBe(true)
    await page.getByRole('link', { name: /Read case study\s*:\s*Accessible shop/ }).click()
    await expect(page).toHaveURL(/\/p\/livia-david\/projects\/project-2$/)
    await expect(page.getByText('Built an accessible checkout.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Live demo' })).toHaveAttribute('href', 'https://project.example.test/')
    await expect(page.getByRole('link', { name: 'Unsafe evidence' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Pat', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: /Back to Lívia/ })).toHaveAttribute('href', '/p/livia-david')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('free profile keeps its own endpoint and layout even with a premium plan field', async ({ page }) => {
  await page.route('**/api/public/profiles/livia-david', route => route.fulfill({ json: { profile: { ...portfolio, plan: 'premium', bio: portfolio.about } } }))
  await page.goto('/u/livia-david')
  await expect(page.getByRole('heading', { name: 'What the labels mean' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Case studies' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Download CV/ })).toHaveCount(0)
})

test('missing and unsafe CV links are hidden without a fake download fallback', async ({ page }) => {
  let cvUrl: string | null = null
  await page.route('**/api/public/portfolios/livia-david', route => route.fulfill({ json: { portfolio: { ...portfolio, cvUrl } } }))
  for (const value of [null, 'javascript:alert(1)', 'https://name:password@example.test/cv.pdf']) {
    cvUrl = value
    await page.goto('/p/livia-david')
    await expect(page.getByRole('heading', { name: portfolio.fullName })).toBeVisible()
    await expect(page.getByRole('link', { name: /Download CV/ })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /Download CV/ })).toHaveCount(0)
  }
})

test('unavailable portfolios do not fall back to the free or private profile', async ({ page }) => {
  const paths: string[] = []
  await page.route('**/api/**', route => {
    paths.push(new URL(route.request().url()).pathname)
    return route.fulfill({ status: 404, json: { message: 'Unavailable', code: 'PROFILE_UNAVAILABLE' } })
  })
  await page.goto('/p/livia-david')
  await expect(page.getByRole('heading', { name: 'This portfolio isn’t available' })).toBeVisible()
  expect(paths.every(path => path === '/api/public/portfolios/livia-david')).toBe(true)
  await expect(page.getByRole('link', { name: /Download CV/ })).toHaveCount(0)
})

test('a failed portfolio request can be retried', async ({ page }) => {
  let unavailable = true
  await page.route('**/api/public/portfolios/livia-david', route => route.fulfill(unavailable
    ? { status: 503, json: { message: 'Unavailable' } }
    : { json: { portfolio } }))
  await page.goto('/p/livia-david')
  await expect(page.getByRole('heading', { name: 'We couldn’t load this profile' })).toBeVisible()
  unavailable = false
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('heading', { name: portfolio.fullName })).toBeVisible()
})
