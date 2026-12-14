# 10. Account and trust basics

> Changed by [iteration 11](11-my-shifts-and-tabs.md): Help and Sign out moved from Settings to Profil / Firma; Settings is opened from there (no gear on the home screen).

Status: **implemented, manual check pending** (slices A to E, 2026-12-12). Google sign-in is **not** part of this iteration (it comes as 10.1).
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, and specs `01`, `02`, `03`, `07`, `08`, `09`.

## 1. Goal

Make Staffo safe to give to strangers:
- email confirmation with a code, and password reset with a code (both through Resend);
- the user can **delete their account** and personal data from the app;
- users can **report** and **block** each other;
- legal texts live in one place and users must accept a new version when it changes;
- there is a support contact and an account section in settings.

## 2. Backend and service prerequisites (not part of the app code)

1. Apply `backend/20261212140000_account_trust.sql`. It adds: `accept_legal`, `block_worker`, `unblock_worker`, `block_company`, `unblock_company`, `list_my_blocks`, `report_worker`, `report_company`, `prepare_account_deletion` (service role only), the tables `company_blocked_workers`, `worker_blocked_companies`, `reports`, a new notification kind `shift_cancelled`, and it changes the search so blocked pairs never match. Direct client inserts into `consents` are removed. Then regenerate `types/database.ts`.
2. Redeploy the Edge Function `push` (it now renders `shift_cancelled`) and deploy the new Edge Function `delete-account` (section 3.4).
3. Configure email for the stage you are testing (section 3 and appendices A and B).

### RPC contract

- **`accept_legal(p_legal_version)`**: records the `terms` and `privacy` consents for that version (idempotent). Errors: `not_authenticated`, `invalid_version`.
- **`block_worker(p_worker)`** (employer): the worker never appears in that company's search again; pending invitations to the worker are withdrawn. Accepted shifts are not touched. Errors: `not_authenticated`, `company_not_found`, `worker_not_found`.
- **`unblock_worker(p_worker)`**, **`unblock_company(p_company)`**: remove a block (silently do nothing if there is none).
- **`block_company(p_match)`** (worker): blocks the company behind that invitation; its pending invitations to the worker are declined, and the company can no longer find or invite the worker. Errors: `not_authenticated`, `profile_not_found`, `match_not_found`.
- **`list_my_blocks()`**: for a worker `[{company_id, name, created_at}]`, for an employer `[{worker_id, first_name, created_at}]`, newest first.
- **`report_worker(p_worker, p_reason, p_details?)`** (employer) and **`report_company(p_match, p_reason, p_details?)`** (worker). Reasons: `spam`, `fake_profile`, `inappropriate_photo`, `harassment`, `scam`, `other`. Details are optional, at most 1000 characters. At most 10 reports per 24 hours. Errors: `not_authenticated`, `company_not_found`, `worker_not_found`, `match_not_found`, `invalid_reason`, `details_too_long`, `report_limit`.
- **Edge Function `delete-account`** (POST, no body, `Authorization` header with the user's session): deletes the account. Returns `200 {ok:true}`, or `401`, or `500 {error:"prepare_failed" | "delete_failed"}`. It is safe to call again after a failure.

What account deletion does (server side):
- **Worker:** employers with a future accepted shift are notified (`shift_cancelled`), the place is freed (a filled request reopens), all invitations and the profile, photos, tokens and consents are removed.
- **Employer, only member of the company:** future open and filled requests are cancelled, accepted and pending workers are notified, and the company with its venue and requests is deleted. If the company has other members it stays and only the membership goes.
- Reports about the user are kept (evidence); the reporter's link is cleared if the reporter is deleted.

## 3. Setup and a gradual testing path

Iteration 10 is split into **slices** (section 4.9). Most of them need **no email at all**, so you can test gradually. Email is needed only for the two code flows (confirmation and reset), and there are three ways to get it, from simplest to production. Move up one stage at a time.

### 3.0 Stage 0: no email (slices A, B, C)
- Keep **Confirm email off** (local default, or the hosted switch under Authentication, Providers, Email).
- Create test accounts normally in the app, or in Supabase Studio (the admin web interface: local `http://127.0.0.1:54323`, hosted: the project dashboard) with Authentication, Users, Add user, **Auto Confirm User** ticked.
- Everything except the two code flows works: legal gate, help, settings, report and block, account deletion.

### 3.1 Stage 1: local Supabase with the built-in mail catcher (slices D and E, recommended first)
Local Supabase catches every email in **Mailpit**, a web page on your computer. Nothing leaves your machine and any address works (`a@test.pl`, `b@test.pl`...), so you can create as many accounts as you like.

1. Copy `backend/templates/confirmation.html` and `backend/templates/recovery.html` into `supabase/templates/` of your Supabase project.
2. In `supabase/config.toml` set (merge with what is there, do not duplicate sections):
   ```toml
   [auth.email]
   enable_signup = true
   enable_confirmations = true
   max_frequency = "5s"      # short resend cooldown for testing only (the default is 1m)
   otp_length = 6
   otp_expiry = 3600

   [auth.email.template.confirmation]
   subject = "Twój kod Staffo: {{ .Token }}"
   content_path = "./supabase/templates/confirmation.html"

   [auth.email.template.recovery]
   subject = "Kod do zmiany hasła w Staffo: {{ .Token }}"
   content_path = "./supabase/templates/recovery.html"
   ```
   The `content_path` form (`./supabase/templates/...` or `./templates/...`) differs between CLI versions; check the CLI docs for yours.
3. Restart: `supabase stop` then `supabase start`. Run `supabase status` and note the **Mailpit** URL (normally `http://127.0.0.1:54324`) and the API URL.
4. Point the app at the local API (`.env.local` with the computer's LAN IP, as in iteration 1; restart `npx expo start --dev-client -c`). The phone needs to reach `http://<LAN IP>:54321`; Mailpit is opened in the browser **on the computer**. If the development build refuses plain `http://` addresses, use a hosted project instead (stage 2); I did not verify how development builds treat cleartext traffic.
5. Test: register `a@test.pl`, open Mailpit, read the 6-digit code, enter it. If you see a link instead of a code, the template path is wrong (the default template was used).
6. Local Edge Functions (for slice C, account deletion): in a second terminal run `supabase functions serve --no-verify-jwt` (check `supabase functions serve --help` for your CLI version). The platform provides `SUPABASE_URL` and the service key to local functions; check the logs if the function says they are missing.
7. Local limits: no hourly email limit; the resend cooldown is `max_frequency`.

### 3.2 Stage 2: hosted project with Gmail SMTP (tests only)
Use this to test against a hosted project before you own a domain. Gmail delivers to any recipient.

1. Google account: turn on **2-Step Verification**, then create an **app password** (Google Account, Security, App passwords). Your normal password does not work.
2. Supabase dashboard of the **development** project: Authentication, Notifications, Email, **SMTP Settings**: enable custom SMTP. Host `smtp.gmail.com`, port `465` (or `587`), username your full Gmail address, password the app password, sender email the same address, sender name `Staffo`. Save.
3. Authentication, Email Templates: paste the two templates from appendix B (subject and body for "Confirm sign up" and "Reset password").
4. Authentication, Providers, Email: switch **Confirm email** on.
5. Authentication, Rate limits: after enabling custom SMTP in the dashboard the email limit is 30 per hour. Keep the resend interval at 60 seconds.
6. Test accounts: use `yourname+worker1@gmail.com`, `yourname+employer1@gmail.com`; all arrive in one inbox.
7. Limits: roughly 500 messages per day; the sender is a Gmail address and mails may land in spam. **Not for real users.**

### 3.3 Stage 3: hosted project with Resend and your own domain (pilot)
1. Resend, Domains: add your domain and create the DNS records Resend shows (SPF, DKIM); wait until it is verified. Resend's Supabase guide lists a verified domain as a prerequisite, and Resend's test sender `onboarding@resend.dev` only delivers to your own Resend account address, so do not rely on it for testers.
2. Resend, API Keys: create a key `supabase-smtp` (sending permission).
3. Supabase, Authentication, Notifications, Email, SMTP Settings: host `smtp.resend.com`, port `465`, username `resend`, password the API key, sender `no-reply@<your domain>`, sender name `Staffo`.
4. Templates, Confirm email, rate limits as in stage 2 (raise the hourly limit if the pilot needs it).
5. Test: sign up with a mailbox at another provider (Gmail, Outlook) and check delivery time and the spam folder. Use a mail-tester site to check the SPF and DKIM score.
6. Store the Resend key only in Supabase and in your password manager.

### 3.4 Edge Functions on the hosted project
```
supabase functions deploy push --no-verify-jwt
supabase functions deploy delete-account --no-verify-jwt
```
`delete-account` needs no secrets (the platform provides the service key). `push` needs the secrets from iteration 8.

### 3.5 Summary

| Stage | Email | Where | What you can test |
|---|---|---|---|
| 0 | none | local or hosted | slices A, B, C |
| 1 | Mailpit | local | + D, E, with unlimited test accounts |
| 2 | Gmail SMTP | hosted dev project | D and E against the hosted setup; tests only |
| 3 | Resend + own domain | hosted | the real thing, before the pilot |

## 4. Scope (app)

### 4.1 Email confirmation (code)
- After registration, when Supabase returns no session (confirmation on), go to `(auth)/verify-email` with the email as the only parameter (never the password).
- Screen: explanation, a 6-digit code field (numeric, auto-focus, paste friendly), **"Potwierdź"**, **"Wyślij kod ponownie"** with a 60-second countdown, and **"Zmień adres e-mail"** (back to registration).
- `supabase.auth.verifyOtp({ email, token, type: 'signup' })`; on success the session exists and the normal guard continues with onboarding. Check the supabase-js docs for the installed version for the exact `type` values.
- Resend: `supabase.auth.resend({ type: 'signup', email })`.
- Logging in with an unconfirmed address (error "Email not confirmed") sends the code again and opens the same screen.
- Hint under the field: check spam; if you already have an account, sign in.

### 4.2 Password reset (code)
- Login screen: **"Nie pamiętasz hasła?"** opens `(auth)/forgot-password` (email field, "Wyślij kod").
- It always shows the same neutral result ("Jeśli konto istnieje, wysłaliśmy kod"), whether or not the address is registered, then opens `(auth)/reset-password`.
- `reset-password`: email (read-only), 6-digit code, new password (minimum 8, as in iteration 1), repeat password, "Zmień hasło", and "Wyślij kod ponownie" with the same countdown.
- Submit does two steps: `verifyOtp({ email, token, type: 'recovery' })` then `updateUser({ password })`. Between the two steps the session already exists, so the app keeps a **recovery-in-progress flag** in the auth context; `resolveArea` returns `recovery` while it is set, so the user is not sent into the app before the password changed. On success clear the flag and continue; on any failure after the first step, sign out and show the error.
- Resend and send are rate limited by Supabase; map the error (section 7).

### 4.3 Legal texts and re-acceptance
- Content lives in `content/legal/<pl|en>/terms.md` and `privacy.md`, shown by `(app)/legal/[doc].tsx` with a simple renderer for headings and paragraphs (no new library).
- `lib/legal.ts` exports `LEGAL_VERSION` (still `0.1-draft`, with placeholder text from iteration 2 appendix A). Onboarding uses the same constant. **The AI must not invent real legal text.** Real texts are supplied by the user; replacing them and bumping the version is a content change only.
- **Gate:** when a signed-in user with a role has no `terms` and `privacy` consent rows for `LEGAL_VERSION` (select from `consents`), the guard shows `(legal-update)`: the two documents, **"Akceptuję"** (calls `accept_legal`) and **"Wyloguj"**. Nothing else is reachable until accepted. `resolveArea` returns `legal-update`.
- The three screens (login, register, onboarding consents) link to the same documents.

### 4.4 Account section in settings
Extend `(app)/settings.tsx` (iteration 8) with sections: Notifications (existing), **Konto** (e-mail shown read-only; "Zablokowani"; "Usuń konto"), **Informacje** ("Regulamin", "Polityka prywatności", "Pomoc"), "Wyloguj", and the app version at the bottom.

### 4.5 Help (support)
`(app)/help.tsx`: short FAQ with three to five placeholder questions and answers in i18n, and **"Napisz do nas"** which opens `mailto:` with the address from `lib/config.ts` (`SUPPORT_EMAIL`, placeholder `support@example.com` until the user gives the real one), a subject, and a body prefilled with the app version and platform (no user id, no email, no phone).

### 4.6 Delete account
- Screen `(app)/settings/delete-account.tsx`:
  - a plain list of what will be deleted (profile and photo, invitations and shifts, notification settings; for an employer who is the only member also the company and its requests, and affected workers are notified);
  - **a password field** to confirm identity;
  - a red **"Usuń konto"** button and a confirmation dialog.
- Flow: `signInWithPassword(email, password)` to verify the password, then `functions.invoke('delete-account')`. On success: remove the local push token (best effort), clear the query cache, sign out locally, show a short goodbye screen with a button back to login. On failure show the message; the user can retry (the function is idempotent).
- Disabled while running; no double submit. The email and password are never logged.

### 4.7 Block and report
- **Report sheet** (`ReportSheet` component): a list of reasons (section 2), an optional text field (max 1000 characters with a counter), "Wyślij zgłoszenie", then a short thank-you message. Reports are reviewed manually (appendix C).
- **Employer:** an overflow menu "⋯" on the **worker card** (search results), the **invitation row** and the **accepted contact view** with "Zgłoś" and "Zablokuj". Blocking asks for confirmation ("Ten pracownik nie pojawi się już w Twoich wyszukiwaniach."); then the card or row disappears and the lists refresh.
- **Worker:** a "⋯" menu on **invitation details** with "Zgłoś firmę" and "Zablokuj firmę" (confirmation: "Firma nie będzie mogła Cię znaleźć ani zapraszać."). After blocking, go back to the list.
- **Settings, "Zablokowani":** the list from `list_my_blocks` with an "Odblokuj" button per row; empty state "Nikogo nie zablokowano".
- Blocking never cancels already accepted shifts, and contacts of accepted shifts stay visible until the shift flow ends.

### 4.8 Data layer
- `features/account/`: `api.ts` (`deleteAccount`, `sendResetCode`, `verifySignupCode`, `resendSignupCode`, `verifyRecoveryCode`, `updatePassword`), `hooks.ts`, `schemas.ts` (Zod for the code and password forms).
- `features/safety/`: `api.ts` (`blockWorker`, `unblockWorker`, `blockCompany`, `unblockCompany`, `listMyBlocks`, `reportWorker`, `reportCompany`), `hooks.ts`, `schemas.ts`, `components/ReportSheet.tsx`.
- `features/legal/`: `api.ts` (`getLegalAcceptance`, `acceptLegal`), `hooks.ts`.
- Query keys: `['blocks']`; after a block invalidate `['blocks']`, the workers list `['request', id, 'workers']`, `['request', id, 'invitations']` and `['invitations']`.
- Extend `resolveArea` (pure function and its tests) with `recovery` and `legal-update`.

### 4.9 Suggested build and test slices

Build and test one slice at a time (each ends with the checks `tsc`, lint, Jest and the matching manual items in section 10).

| Slice | Content | Needs |
|---|---|---|
| A | Migration, legal texts and gate (4.3), account section and Help in settings (4.4, 4.5) | stage 0 |
| B | Report and block (4.7), "Zablokowani" list | stage 0 |
| C | Account deletion (4.6) with the `delete-account` function | stage 0 and local or hosted functions |
| D | Email confirmation by code (4.1) | stage 1, 2 or 3 |
| E | Password reset by code (4.2), recovery flag in `resolveArea` | stage 1, 2 or 3 |

### 4.10 As built (2026-12-12)

Decided by the user before implementation:
- **Password reset errors:** a weak or reused password shows a field error and can be retried (the code is not asked again). Any other failure after the code signs the user out. The recovery flag is stored, so a start after a killed app signs out first.
- **Legal pages:** one public route `app/legal/[doc].tsx`, reachable from every area, instead of `(app)/legal/[doc].tsx`. The texts are markdown strings in `content/legal/<pl|en>/*.ts`.
- **Account deletion entry:** also on the onboarding, setup-wizard and awaiting-verification screens. The screen is the root route `app/delete-account.tsx` instead of `(app)/settings/delete-account.tsx`. The legal re-acceptance screen offers only accept and sign out.

Differences from the text above:
- The code is verified with type `email` (`signup` is deprecated in the installed auth-js).
- Blocking does not hide invitation rows: a pending invitation shows as withdrawn and accepted ones stay (the backend list returns them).
- "⋯" on the invitation row also covers the accepted contact, which is part of the row.
- `shift_cancelled` opens the request for an employer.

## 5. Out of scope

Google or other social sign-in (10.1), phone login, changing the email or the password while signed in (use "forgot password"), two-factor authentication, CAPTCHA, an admin screen for reports, appeals, automatic moderation, a data export (a copy of data is handled by email through support for now), a grace period or "undo" for deletion, showing "deleted user" in other people's history, blocking by phone or email, cancelling accepted shifts (iteration 11).

## 6. Libraries

No new libraries are needed. (If the AI wants one, for example for markdown rendering, it asks first.)

## 7. Error mapping

| Code or situation | Message key | Behaviour |
|---|---|---|
| wrong or expired code (`otp_expired`, invalid token) | `account.errors.codeInvalid` | keep the screen, offer "Wyślij kod ponownie" |
| rate limit (`over_email_send_rate_limit`, `over_request_rate_limit`) | `account.errors.tooManyRequests` | message, keep the countdown |
| email not confirmed on login | none | send the code, open the verify screen |
| weak or same password | `account.errors.password` | field error |
| `delete-account` 401 | sign out | login screen |
| `delete-account` 500 | `account.errors.deleteFailed` | message, retry possible |
| wrong password in the delete flow | `account.errors.wrongPassword` | field error |
| `report_limit` | `safety.errors.reportLimit` | message |
| `invalid_reason`, `details_too_long` | `safety.errors.invalid` | field error |
| `worker_not_found`, `match_not_found`, `company_not_found` | `safety.errors.notFound` | message; refresh the list |
| `profile_not_found` | `safety.errors.notFound` | message |
| `invalid_version` | `common.errors.unknown` | message (a bug) |
| `not_authenticated` or status 401 | sign the user out | login screen |
| network failure | `common.errors.network` | message, keep the screen |
| anything else | `common.errors.unknown` | message |

## 8. i18n

New namespaces: `account`, `safety`, `legal`. Provide `pl` and `en`; Polish is the reference. Minimum keys:

| Key | PL | EN |
|---|---|---|
| `account.verify.title` | Potwierdź adres e-mail | Confirm your email |
| `account.verify.body` | Wysłaliśmy 6-cyfrowy kod na {{email}}. | We sent a 6-digit code to {{email}}. |
| `account.verify.confirm` | Potwierdź | Confirm |
| `account.verify.resend` | Wyślij kod ponownie | Send the code again |
| `account.verify.resendIn` | Ponownie za {{seconds}} s | Again in {{seconds}} s |
| `account.verify.changeEmail` | Zmień adres e-mail | Change email |
| `account.forgot.link` | Nie pamiętasz hasła? | Forgot your password? |
| `account.forgot.title` | Resetowanie hasła | Reset password |
| `account.forgot.sent` | Jeśli konto istnieje, wysłaliśmy kod. | If an account exists, we sent a code. |
| `account.reset.submit` | Zmień hasło | Change password |
| `account.delete.title` | Usuń konto | Delete account |
| `account.delete.warning` | Tej operacji nie można cofnąć. | This cannot be undone. |
| `account.delete.confirm` | Usuń konto | Delete account |
| `account.delete.done` | Konto zostało usunięte. | Your account has been deleted. |
| `legal.update.title` | Zmieniły się nasze zasady | Our terms have changed |
| `legal.update.accept` | Akceptuję | I accept |
| `legal.terms` | Regulamin | Terms of service |
| `legal.privacy` | Polityka prywatności | Privacy policy |
| `safety.report` | Zgłoś | Report |
| `safety.block` | Zablokuj | Block |
| `safety.unblock` | Odblokuj | Unblock |
| `safety.reasons.spam` | Spam | Spam |
| `safety.reasons.fake_profile` | Fałszywy profil | Fake profile |
| `safety.reasons.inappropriate_photo` | Nieodpowiednie zdjęcie | Inappropriate photo |
| `safety.reasons.harassment` | Nękanie | Harassment |
| `safety.reasons.scam` | Oszustwo | Scam |
| `safety.reasons.other` | Inne | Other |
| `safety.reported` | Dziękujemy. Sprawdzimy zgłoszenie. | Thank you. We will review the report. |
| `safety.blockedEmpty` | Nikogo nie zablokowano | Nobody is blocked |
| `help.title` | Pomoc | Help |
| `help.contact` | Napisz do nas | Contact us |

The agent completes the rest. The user reviews Polish copy.

## 9. Acceptance criteria

1. With "Confirm email" on: registration leads to the code screen; the correct code logs the user in and continues to onboarding; a wrong or expired code shows a message; "resend" works after the countdown.
2. Logging in with an unconfirmed address sends a code and opens the code screen.
3. Password reset: neutral message for any address; with the code and a new password the user is signed in with the new password, and the old password stops working. The user is never inside the app between code verification and the password change.
4. The legal gate appears after `LEGAL_VERSION` changes (test by bumping it) and blocks the app until accepted; accepting records the consents in the database.
5. Account deletion removes the auth user and all personal data (check in Studio: profile, worker or company rows, photos folder, push tokens); signing in again with the old credentials fails.
6. A worker deleting an account with a future accepted shift produces a push for the employer and reopens a filled request; an employer deleting a sole-owner company produces pushes for accepted workers and removes the company.
7. Employer blocking a worker: the worker disappears from search, pending invitations are withdrawn, the block appears in "Zablokowani", and "Odblokuj" restores it. Worker blocking a company: invitations are declined, the company's search no longer returns the worker, the company cannot invite them.
8. A report is stored (check in Studio) with the right reason and details; the 11th report within 24 hours is refused.
9. "Pomoc" opens a prefilled email to `SUPPORT_EMAIL`; settings shows the legal documents, the account section and the app version.
10. Emails, passwords, codes and tokens are not logged. Messages for reset and sign-up do not reveal whether an address exists.
11. The client never writes `consents`, `reports`, or the block tables directly. Verify in code.
12. All text in Polish and English; small phone layouts work.
13. `npx tsc --noEmit`, `npx expo lint`, `npx jest` pass.

## 10. Tests

**Automated (Jest + RNTL, mocked Supabase):**
- `resolveArea`: new areas `recovery` and `legal-update`, plus all earlier cases.
- Code and password schemas (6 digits, minimum length, repeat password).
- Verify-email screen: submit, wrong code, resend countdown, unconfirmed-login path.
- Forgot and reset screens: neutral message, two-step submit, recovery flag set and cleared on success and on failure.
- Legal gate: shown when consents are missing, accepting calls `accept_legal`.
- Delete account: password check failure, function failure then retry, success clears cache and signs out.
- Block and report: `ReportSheet` validation, block confirmation, list refresh after block and unblock, settings "Zablokowani".
- Error mapping rows of section 7.

**End-to-end (Maestro):** `.maestro/auth-code-screens.yaml` only checks that the verify-email and forgot-password screens render (a flow cannot read emails). `.maestro/block-report.yaml`: as an employer open a worker card, report and block it, see the card disappear.

**Manual checklist (development build):**
- [ ] Stage 0 done (slices A, B, C); then the email stage you chose in section 3 (slices D, E).
- [ ] Register with that address: the email arrives with a 6-digit code; confirm; onboarding continues.
- [ ] Wrong code, expired code (wait or use an old one), resend before and after the countdown.
- [ ] "Forgot password": code arrives, password changes, old password fails, new works.
- [ ] Bump `LEGAL_VERSION` locally: the gate appears; accepting continues; the database has the new rows.
- [ ] Worker blocks a company and employer blocks a worker (both directions, with pending invitations); unblock from settings.
- [ ] Report from a worker card and from an invitation; rows appear in `reports`; the 11th is refused.
- [ ] Delete a worker with an accepted future shift on a filled request: the employer gets the push, the request reopens.
- [ ] Delete an employer account that is the only member: workers get pushes; the company is gone; the workers' lists no longer show it.
- [ ] Deleted accounts cannot sign in; the Storage folder `avatars/<user id>/` is gone.
- [ ] Polish and English complete.

## 11. Decisions (2026-12-12)

| Topic | Decision |
|---|---|
| Email | Gradual path: none, local Mailpit, hosted with Gmail SMTP (tests), Resend with own domain (pilot) |
| Confirmation and reset | A 6-digit code entered in the app (no deep links) |
| Confirmation required | Yes, before using the app |
| Account deletion | Permanent; personal data removed; a sole-owner company and its requests are deleted; counterparts are notified; a password re-entry is required |
| History of deleted users | Their invitations and shifts disappear from the other side's lists (the schema deletes them with the account) |
| Blocking | Employer blocks workers; worker blocks companies; pending invitations are withdrawn or declined; accepted shifts stay |
| Reports | Six reasons plus optional text; stored for manual review in Studio; no admin UI yet |
| Legal texts | Bundled markdown, one version constant, re-acceptance gate; real texts supplied by the user |
| Support | A help screen with a prefilled mailto; the real email is still open |
| Google sign-in | Separate iteration 10.1 |
| Abuse protection | Supabase built-in rate limits, no CAPTCHA |

**Known limitations**
- Resend needs a verified domain for real recipients (its test sender only reaches your own address). For development use local Mailpit (stage 1) or Gmail SMTP (stage 2); the pilot needs stage 3.
- The Edge Function `delete-account` and the Resend flow could not be run in my environment. The SQL part (`prepare_account_deletion`, blocks, reports, consents) was tested locally; the first real run is the manual checklist.
- Consent records are deleted with the account. Whether proof of consent should be kept is a question for the lawyer; changing it later means anonymising instead of deleting.
- Deleting an account removes the counterpart's history of that invitation or shift. If you prefer to keep anonymised history, the schema must change (nullable references).
- Reports about a deleted user are kept, without personal data beyond the user id.
- A user who already has an account and registers again with the same email gets no new account; Supabase hides this on purpose, so the verify screen may wait for a code that never arrives. The hint "sign in if you already have an account" covers it.
- `SUPPORT_EMAIL` and the legal texts are still placeholders.

## 12. Definition of done

All acceptance criteria met, tests green, `docs/specs/CHANGELOG.md` updated, status set to "done", deferred items listed.

---

## Appendix A. Where each email setting lives (reference)

| Setting | Local (`supabase/config.toml`) | Hosted (dashboard) |
|---|---|---|
| Confirm email | `[auth.email] enable_confirmations` | Authentication, Providers, Email |
| Code length and expiry | `otp_length`, `otp_expiry` (defaults 6 and 3600 s) | Authentication, Providers, Email |
| Resend cooldown | `max_frequency` (default 1m) | Authentication, Rate limits |
| Templates | `[auth.email.template.confirmation]` and `.recovery` | Authentication, Email Templates |
| SMTP | not needed (Mailpit) | Authentication, Notifications, Email, SMTP Settings |
| Mailpit | `supabase status` (default `http://127.0.0.1:54324`) | none |

SMTP values: Gmail `smtp.gmail.com` / 465 / full address / app password. Resend `smtp.resend.com` / 465 / `resend` / API key. Verify the dashboard paths in your project; the menu names change from time to time.

## Appendix B. Email templates (Authentication, Email Templates)

**Confirm sign up**: subject `Twój kod Staffo: {{ .Token }}`

```html
<h2>Witaj w Staffo</h2>
<p>Twój kod potwierdzający adres e-mail:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
<p>Wpisz go w aplikacji. Jeśli to nie Ty zakładałeś konto, zignoruj tę wiadomość.</p>
```

**Reset password**: subject `Kod do zmiany hasła w Staffo: {{ .Token }}`

```html
<h2>Zmiana hasła</h2>
<p>Twój kod do zmiany hasła:</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
<p>Wpisz go w aplikacji. Jeśli to nie Ty, zignoruj tę wiadomość: hasło się nie zmieni.</p>
```

Do not use `{{ .ConfirmationURL }}`; the app does not use links.

## Appendix C. Reviewing reports (Supabase Studio SQL editor)

```sql
select r.created_at, r.target_type, r.target_id, r.reason, r.details, r.status
from public.reports r where r.status = 'new' order by r.created_at;

-- who is the target
select first_name from public.profiles where id = '<target id>';       -- worker
select name, tax_id from public.companies where id = '<target id>';    -- company

update public.reports set status = 'reviewed' where id = '<report id>';
```

To act on a user, remove the photo (spec 09 appendix A), hide the profile (`update public.worker_profiles set is_visible = false where user_id = '<id>'`), or delete the auth user in Studio (Authentication, Users).
