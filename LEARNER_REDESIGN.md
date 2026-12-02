# Learner redesign

This local implementation follows the desktop and mobile exports in SkillCred (6).zip, with bundled DM Sans. Signup and protected workspace routes are for learners. Public data uses the documented public endpoints; no private learner endpoint is used to fill a visitor's view.

## Preserved integrations

- Password and Google authentication, access-token/user persistence, email verification and reset.
- Learner projects, certificates, achievements, skills, settings and sharing.
- One-time Paystack checkout, payment-return parameters and server-side payment verification.
- Server-provided edit/delete permissions and saved learner data.

Old review request actions and review-status controls are no longer part of the work lists. Projects retain draft/published filtering. The share-settings wire key showPendingAndSelfReported stays compatible with the existing backend, while the label describes self-reported work. Skill verification flags still come from the backend; the frontend does not turn previous records into practical-test results.

## Public profile and Premium portfolio

- `/u/:handle` remains the free profile and reads `GET /api/public/profiles/:handle`.
- `/p/:handle` is the Premium portfolio and reads `GET /api/public/portfolios/:handle`, using the `{ portfolio }` response documented in the backend team's December handoff (`hunger.pdf`).
- `/p/:handle/projects/:projectId` displays a case study from that same public response, including published evidence links and teammates. Featured projects appear first, preserving their supplied order.
- An unavailable, disabled or expired portfolio receives the same unavailable screen on HTTP 404. The frontend does not expose the reason or substitute private data.
- Portfolio `tagline`, `about`, `links`, `cvUrl`, `email`, `openToWork`, projects, skills, certifications and achievements use the documented fields. Hidden email and empty CV URLs produce no corresponding controls.
- Vera skill scores display out of 1000, while built-in test scores use percent. Published credential links appear only for skills with a passed date and a safe HTTP(S) URL.

No example people, projects, CVs or paid status are injected into production. Premium availability is determined by the public portfolio endpoint, not by the visitor's plan.

The backend handoff explicitly defers the Contact button to the future recruiter inbox. Contact buttons and message/sent dialogs are therefore not rendered in the Premium portfolio, even if `contactEnabled` is returned. No message is sent and no sending endpoint is guessed. The existing free profile's published email link is preserved.

Download CV opens the learner's published HTTP(S) `cvUrl` in a new tab. Visitors use the file host's download control. There are no uploads, generated CVs, private account-data exports or unsupported download-count requests. Cross-origin hosts control whether a file opens or downloads; the UI explains that step. When no valid CV URL is published, the button is absent.

The partner owns the authenticated portfolio settings editor (`GET/PUT /api/learner/portfolio` and preview). It must save `cvUrl` as a web URL, or null to clear it, and publish the `/p/:handle` path. Direct messaging and download analytics remain backend follow-up work. The Vera test-taking/results journey is outside this public-page change.

## Validation

Validation completed on 1 December 2026: 29 authentication/Google unit tests, TypeScript, ESLint and the production build passed. All 48 current browser cases passed across the main run and targeted reruns after fixes. Coverage includes onboarding, signup and legacy routes, email-verification gating, billing return paths, learner items, free versus Premium public routing, CV visibility, unavailable profiles, case studies and skill scores. Signup tests mock external services to keep route checks independent of third-party scripts.

Desktop (1440px) and mobile (375px) screenshots of the landing, signup, free profile, Premium portfolio and case-study pages were inspected, with no horizontal overflow. Screenshots and test reports stay local and are not committed. Live OAuth, email delivery, payment completion and external CV hosting still require their real services. Browser API checks use fixtures based on the documented contract.
