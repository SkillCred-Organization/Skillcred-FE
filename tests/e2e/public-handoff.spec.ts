import { test, expect, type Page } from '@playwright/test'
import { mockBackend } from './fixtures'

const portfolio = {
  fullName: 'Ada Okafor', handle: 'ada', headline: 'Developer', about: 'I build useful software.',
  contactEnabled: true, cvUrl: 'https://cv.example.test/ada.pdf',
  projects: [{ id: 'project-1', title: 'Payments API', summary: 'A reliable payments service', details: { problem: 'Double payments', whatYouBuilt: 'An API', outcome: 'Reliable payments' } }],
  skills: [{ name: 'Node.js', verified: true, credentialUrl: 'https://credential.example.test/node' }, { name: 'Docker', verified: false, passedAt: '2026-12-01' }],
  certifications: [], achievements: [],
}
async function setupPublic(page: Page, enabled = true) {
  await page.route(/https:\/\/.*(?:googletagmanager\.com|clarity\.ms)\//, route => route.abort())
  await page.route('**/api/public/portfolios/ada', route => route.fulfill({ json: { portfolio: { ...portfolio, contactEnabled: enabled } } }))
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js*', route => route.fulfill({ contentType: 'application/javascript', body: `
    window.turnstile = {
      render(element, options) {
        const button = document.createElement('button');
        button.type = 'button'; button.textContent = 'Complete test security check';
        button.onclick = () => options.callback('test-only-token');
        element.appendChild(button);
        return 'mock-widget';
      },
      remove() { document.querySelectorAll('[aria-label="Security check"]').forEach(el => el.replaceChildren()); }
    };
  ` }))
  const events: string[] = []
  await page.route('**/api/public/portfolios/ada/events', route => {
    expect(route.request().headers().authorization).toBeUndefined()
    events.push(route.request().postDataJSON().type)
    return route.fulfill({ status: 204 })
  })
  return events
}
async function openContact(page: Page) {
  await page.getByRole('button', { name: 'Contact Ada', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Message Ada', exact: true })
  await dialog.getByLabel('Your name', { exact: true }).fill('Tunde Bello')
  await dialog.getByLabel('Your email', { exact: true }).fill('tunde@example.test')
  await dialog.getByLabel('Message', { exact: true }).fill('We would like to discuss a role with you.')
  await dialog.getByRole('button', { name: 'Complete test security check' }).click()
  return dialog
}
const noKey = process.env.PLAYWRIGHT_TURNSTILE_SITE_KEY === ''

test.describe('public contact with configured CAPTCHA', () => {
  test.skip(noKey, 'Run the separate missing-key case with an empty site key.')
  for (const width of [375, 1440]) {
    test(`contact validates and sends one public message at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      const events = await setupPublic(page)
      const requests: { key: string; body: Record<string, string> }[] = []
      await page.route('**/api/public/portfolios/ada/messages', async route => {
        expect(route.request().headers().authorization).toBeUndefined()
        requests.push({ key: route.request().headers()['idempotency-key'], body: route.request().postDataJSON() })
        await route.fulfill({ status: 202, json: { accepted: true } })
      })
      await page.goto('/p/ada')
      await page.getByRole('button', { name: 'Contact Ada', exact: true }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog.getByRole('button', { name: 'Send message', exact: true })).toBeDisabled()
      await dialog.getByRole('button', { name: 'Complete test security check' }).click()
      await dialog.getByRole('button', { name: 'Send message', exact: true }).click()
      await expect(dialog.getByText('Enter a name between 2 and 100 characters.')).toBeVisible()
      expect(requests).toHaveLength(0)
      await dialog.getByLabel('Your name', { exact: true }).fill('Tunde Bello')
      await dialog.getByLabel('Your email', { exact: true }).fill('tunde@example.test')
      await dialog.getByLabel('Message', { exact: true }).fill('We would like to discuss a role with you.')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.screenshot({ path: `test-results/contact-${width}.png`, fullPage: true })
      await dialog.getByRole('button', { name: 'Send message', exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Message sent', exact: true })).toBeVisible()
      expect(requests).toHaveLength(1)
      expect(requests[0].key).toBeTruthy()
      expect(requests[0].body).toEqual({ name: 'Tunde Bello', email: 'tunde@example.test', message: 'We would like to discuss a role with you.', website: '', captchaToken: 'test-only-token' })
      expect(events).toEqual(['contact_click'])
      await page.screenshot({ path: `test-results/contact-sent-${width}.png`, fullPage: true })
      await page.getByRole('button', { name: 'Done', exact: true }).click()
      await expect(page.getByRole('button', { name: 'Contact Ada', exact: true })).toBeFocused()
    })
  }
  test('retries keep the message and idempotency key, and require a fresh security check', async ({ page }) => {
    await setupPublic(page)
    const keys: string[] = []
    await page.route('**/api/public/portfolios/ada/messages', route => {
      keys.push(route.request().headers()['idempotency-key'])
      return route.fulfill(keys.length === 1 ? { status: 503, json: { message: 'Please try again.' } } : { status: 202, json: { accepted: true } })
    })
    await page.goto('/p/ada')
    const dialog = await openContact(page)
    await dialog.getByRole('button', { name: 'Send message', exact: true }).click()
    await expect(dialog.getByRole('alert')).toContainText('Please try again.')
    await expect(dialog.getByLabel('Message', { exact: true })).toHaveValue('We would like to discuss a role with you.')
    await expect(dialog.getByRole('button', { name: 'Send message', exact: true })).toBeDisabled()
    await dialog.getByRole('button', { name: 'Complete test security check' }).click()
    await dialog.getByRole('button', { name: 'Send message', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Message sent', exact: true })).toBeVisible()
    expect(keys).toHaveLength(2)
    expect(keys[1]).toBe(keys[0])
  })
  for (const [code, status, text] of [
    ['CAPTCHA_FAILED', 400, 'Please complete the check and try again.'],
    ['CONTACT_DISABLED', 403, "This person isn't taking messages right now."],
    ['RATE_LIMITED', 429, 'Too many attempts.'],
    ['INBOX_FULL', 429, 'Please try tomorrow.'],
  ] as const) {
    test(`contact handles ${code} without claiming success`, async ({ page }) => {
      await setupPublic(page)
      await page.route('**/api/public/portfolios/ada/messages', route => route.fulfill({ status, json: { code, message: code } }))
      await page.goto('/p/ada')
      const dialog = await openContact(page)
      await dialog.getByRole('button', { name: 'Send message', exact: true }).click()
      await expect(dialog.getByRole('alert')).toContainText(text)
      await expect(page.getByRole('dialog', { name: 'Message sent', exact: true })).toHaveCount(0)
    })
  }
  test('contact 404 replaces the portfolio with the unavailable screen', async ({ page }) => {
    await setupPublic(page)
    await page.route('**/api/public/portfolios/ada/messages', route => route.fulfill({ status: 404, json: { code: 'PROFILE_UNAVAILABLE' } }))
    await page.goto('/p/ada')
    const dialog = await openContact(page)
    await dialog.getByRole('button', { name: 'Send message', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'This portfolio isn’t available' })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
  test('case studies open the same contact form', async ({ page }) => {
    await setupPublic(page)
    await page.goto('/p/ada/projects/project-1')
    await page.getByRole('button', { name: 'Send a message', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Message Ada', exact: true })).toBeVisible()
  })
})

test('contact is absent when disabled and CV still opens if tracking fails', async ({ page }) => {
  await setupPublic(page, false)
  await page.context().route('https://cv.example.test/ada.pdf', route => route.fulfill({ contentType: 'text/html', body: '<h1>Published CV</h1>' }))
  const events: string[] = []
  await page.route('**/api/public/portfolios/ada/events', route => {
    events.push(route.request().postDataJSON().type)
    return route.fulfill({ status: 503, json: { message: 'Unavailable' } })
  })
  await page.goto('/p/ada')
  await expect(page.getByRole('button', { name: /contact|message/i })).toHaveCount(0)
  const popupPromise = page.waitForEvent('popup')
  await page.getByRole('link', { name: /Download CV/ }).click()
  const popup = await popupPromise
  await expect(popup).toHaveURL('https://cv.example.test/ada.pdf')
  await expect.poll(() => events).toEqual(['cv_download'])
  await popup.close()
})

test('portfolio uses explicit verification and requests fresh public data', async ({ page }) => {
  await setupPublic(page)
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window)
    window.fetch = (input, init) => {
      if (String(input).includes('/api/public/portfolios/')) document.documentElement.dataset.portfolioCache = init?.cache
      return fetch(input, init)
    }
  })
  await page.goto('/p/ada')
  await expect(page.getByText('1 skill verified', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'View credential for Node.js' })).toBeVisible()
  await expect(page.locator('.public-skill-group').filter({ hasText: 'Also works with' })).toContainText('Docker')
  expect(await page.locator('html').getAttribute('data-portfolio-cache')).toBe('no-store')
})

test('missing site key keeps contact unavailable without sending', async ({ page }) => {
  test.skip(!noKey, 'Run with PLAYWRIGHT_TURNSTILE_SITE_KEY empty.')
  await setupPublic(page)
  let sent = 0
  await page.route('**/api/public/portfolios/ada/messages', route => { sent++; return route.abort() })
  await page.goto('/p/ada')
  await page.getByRole('button', { name: 'Contact Ada', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Messaging is temporarily unavailable.')
  await expect(page.getByRole('button', { name: 'Send message', exact: true })).toBeDisabled()
  expect(sent).toBe(0)
})

test('portfolio settings still save only changed fields and preserve contact settings', async ({ page }) => {
  await mockBackend(page)
  let settings = { enabled: true, tagline: 'Builder', about: 'About me', cvUrl: 'https://cv.example.test/old.pdf', links: [], featuredProjectIds: [], showSkills: true, showEmail: false, openToWork: true, contactEnabled: true }
  const writes: unknown[] = []
  await page.route('**/api/learner/projects', route => route.fulfill({ json: { items: [] } }))
  await page.route('**/api/learner/portfolio', route => {
    if (route.request().method() === 'PUT') { const body = route.request().postDataJSON(); writes.push(body); settings = { ...settings, ...body } }
    return route.fulfill({ json: { settings, premium: true, locked: false, handle: 'ada', publicPath: '/p/ada', live: true, needsHandle: false } })
  })
  await page.goto('/app/portfolio')
  await page.getByLabel('CV link', { exact: true }).fill('https://cv.example.test/new.pdf')
  await page.getByRole('button', { name: 'Save portfolio', exact: true }).click()
  await expect.poll(() => writes.length).toBe(1)
  expect(writes).toEqual([{ cvUrl: 'https://cv.example.test/new.pdf' }])
  expect(settings.contactEnabled).toBe(true)
  await page.reload()
  await expect(page.getByLabel('CV link', { exact: true })).toHaveValue('https://cv.example.test/new.pdf')
})
