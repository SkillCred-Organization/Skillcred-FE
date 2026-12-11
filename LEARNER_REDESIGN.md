# Learner redesign

This local implementation follows the desktop and mobile exports in SkillCred (6).zip, with bundled DM Sans. Signup and protected workspace routes are for learners. Public data uses the documented public endpoints; no private learner endpoint is used to fill a visitor's view.

## Preserved integrations

- Password and Google authentication, access-token/user persistence, email verification and reset.
- Learner projects, certificates, achievements, skills, settings and sharing.
- One-time Paystack checkout, payment-return parameters and server-side payment verification.
- Server-provided edit/delete permissions and saved learner data.

Old review request actions and review-status controls are no longer part of the work lists. Projects retain draft/published filtering. The existing share-settings key showPendingAndSelfReported and notification email.verification setting still need a separate migration to the new handoff; these settings are outside this public-portfolio change. Skill verification flags still come from the backend; the frontend does not turn previous records into practical-test results.

## Public profile and Premium portfolio

- `/u/:handle` remains the free profile and reads `GET /api/public/profiles/:handle`.
- `/p/:handle` is the Premium portfolio and reads `GET /api/public/portfolios/:handle`, using the `{ portfolio }` response in the new FE handoff (`Eyah.pdf`). Requests use `cache: no-store` so portfolio view tracking reaches the backend.
- `/p/:handle/projects/:projectId` displays a case study from that same public response, including published evidence links and teammates. Featured projects appear first, preserving their supplied order.
- An unavailable, disabled or expired portfolio receives the same unavailable screen on HTTP 404. The frontend does not expose the reason or substitute private data.
- Portfolio `tagline`, `about`, `links`, `cvUrl`, `email`, `openToWork`, projects, skills, certifications and achievements use the documented fields. Hidden email and empty CV URLs produce no corresponding controls.
- Vera skill scores display out of 1000, while built-in test scores use percent. Portfolio verification badges and credential links require explicit `verified: true`; credential URLs must also use HTTP(S). A passed date alone does not confer verification.

No example people, projects, CVs or paid status are injected into production. Premium availability is determined by the public portfolio endpoint, not by the visitor's plan.

The new handoff supersedes the old Contact deferral. When `contactEnabled` is true, the portfolio and case study open the same Contact modal. It validates name, email and message, obtains a Cloudflare Turnstile token, then posts to `/api/public/portfolios/:handle/messages` without authentication. A retry of the same message keeps its idempotency key and requires a fresh security check. Only an accepted response shows the sent state. Validation, CAPTCHA, disabled-contact, rate-limit, inbox-full and unavailable-profile responses have explicit handling. The free profile's published email link is preserved.

Set `VITE_TURNSTILE_SITE_KEY` at build time (including the Docker build argument) to the public site key supplied by the cloud team. Without it, the modal explains that messaging is unavailable and disables sending. Never put the Turnstile secret in frontend configuration. Browser tests mock the widget and message endpoint; they send no real messages.

Download CV opens the learner's published HTTP(S) `cvUrl` in a new tab. Visitors use the file host's download control. Contact clicks and CV downloads post best-effort events to `/api/public/portfolios/:handle/events`; tracking failures do not block the action. There are no uploads, generated CVs or private account-data exports. Cross-origin hosts control whether a file opens or downloads; the UI explains that step. When no valid CV URL is published, the button is absent.

The partner owns the authenticated portfolio settings editor (`GET/PUT /api/learner/portfolio` and preview). It must save `cvUrl` as a web URL, or null to clear it, and publish the `/p/:handle` path. The editor implementation is unchanged by this handoff update. Regression coverage verifies that editing the CV sends only the changed field and preserves contactEnabled. The separate learner inbox and analytics dashboard remain outside this change. Existing Vera detail/results screens are retained.

## Two-step onboarding and listed skills

About you continues saving learner profile fields. Add skills accepts names of 1–40 characters, up to 20 skills, and saves through `/api/skills/listed`, independently of the test catalogue. Retrying a partial save fetches the existing list before adding missing names. The Skills page uses the same list so onboarding entries remain visible. Optional tests appear only when `testSkillId` is supplied; test launch first adds the test skill and then posts to take-test without a body.

## Validation

Validation completed on 11 December 2026: 29 authentication/Google unit tests, TypeScript, ESLint and the production build passed. All 64 browser cases passed: 63 in the main run and the missing-site-key case in a separate run with an empty key. Coverage includes onboarding and partial-save retries, listed skills and optional test launch, signup and legacy routes, email-verification gating, billing return paths, learner items, pricing without optional project limits, public routing, CV visibility and tracking failure, unavailable profiles, case studies, Contact validation/success/errors/retries, explicit skill verification, and portfolio settings field preservation. External APIs and CAPTCHA are mocked. The build reports a non-blocking JavaScript chunk-size warning.

Desktop (1440px) and mobile (375px) screenshots of the landing, signup, free profile, Premium portfolio and case-study pages were inspected, with no horizontal overflow. Screenshots and test reports stay local and are not committed. Live OAuth, email delivery, payment completion and external CV hosting still require their real services. Browser API checks use fixtures based on the documented contract.
