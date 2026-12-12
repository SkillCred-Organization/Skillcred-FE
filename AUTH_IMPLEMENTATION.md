# Learner authentication

The application uses the locally bundled DM Sans font and shared responsive controls. Device status bars in the design exports are not rendered inside the webpage.

## Local setup

Copy `.env.example` to the ignored `.env.local` and configure `VITE_API_URL` for the backend environment. Set the public `VITE_GOOGLE_CLIENT_ID` and register the exact frontend origin in Google Cloud. Never place a client secret in frontend environment variables. Restart Vite after changing configuration.

Run `npm install`, then `npm run dev`. Check `npm run test:unit`, `npm run lint`, `npm run build` and the relevant Playwright tests before merging. Browser tests use synthetic accounts and mocked API responses; they do not prove live Google sign-in or email delivery.

## Routes and access

- `/signup` opens learner registration directly. Legacy `/signup/learner` and `/user-type` links redirect there.
- `/login` supports password login and the official Google Identity Services button.
- Only a server-provided role of `learner` can open the learner workspace. Other server roles remain distinct and receive an account-status message; the frontend never upgrades or rewrites their role.
- New unverified registrations go to `/verify-email`. Verified new learners go to `/onboarding`, which collects About you and Add skills in two steps.
- Successful login resumes a safe internal `state.from` URL, including query parameters for a Paystack payment return. Without a valid return URL, it opens `/app/dashboard`.
- `/billing/success` requires a learner session and renders outside the dashboard layout. Success is shown only after the backend verifies the payment.
- `/forgot-password`, `/reset/check-email`, `/reset-password?token=...` and `/password-updated` implement the password-reset flow.

## Session and API contract

All HTTP calls use `src/lib/apiClient.ts`. Login and registration save the access token with `tokenStore.set(token)` as `auth_token`, and save the response user as JSON under `auth_user`. Authenticated requests send a Bearer token. Session restoration validates the stored account with `GET /api/auth/me`. Logout, a protected 401 and password-reset success clear the session.

Registration calls `POST /api/auth/register/learner` with `fullName, email, password, acceptedTerms`. Google sends its ID credential to `POST /api/auth/google`; first-time completion explicitly supplies the learner role and Terms consent. Existing users do not silently accept Terms.

Email verification redeems the real link token once, refreshes the current session and opens the learner dashboard after the server confirms verification. A browser without a saved session receives a login link. The email verification token is never stored as an access token.

Password reset uses `POST /api/auth/forgot-password { email }` and `POST /api/auth/reset-password { token, password }`. Confirm-password values remain client-side. Other-device logout is enforced by the backend.

## Learner profile

Onboarding saves only headline, location and skills through `PATCH /api/learner/profile`. Photo upload uses the learner avatar endpoint. The sidebar and dashboard read the authenticated user's name. Profile sharing uses the saved handle and current website origin; it does not invent a public handle.

The public profile reads `GET /api/public/profiles/:handle` without a Bearer token. See `LEARNER_REDESIGN.md` for the portfolio fields and actions that still need backend confirmation.

## Live integration requirements

The backend must allow the frontend origin through CORS and provide appropriate frontend email-link URLs. Google must authorize the local and deployed origins. Real email delivery, OAuth completion and production permissions need checks against the matching backend environment. Frontend guards do not replace backend authorization.
