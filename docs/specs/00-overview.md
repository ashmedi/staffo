# 00. Product overview and roadmap

Status: **MVP feature-complete in code, device testing pending** (synced with the code 2026-12-11). Source documents: the original concept document ("Marketplace do szybkiego znajdowania dostępnych pracowników") and the Supabase migrations in `supabase/migrations/` (maintained separately from the app). Reports: `docs/reports/mvp-business-report.md`, `docs/reports/mvp-technical-report.md`.

## 1. Product in one paragraph

An on-demand workforce marketplace. Workers keep a short profile with skills, location and availability. Employers describe a concrete need (who, where, when, how much) and get a list of matching available workers. They invite them; workers accept or decline; after acceptance both sides can see each other's phone number. A match is only consent to contact, not employment.

First segment: **gastronomy** (waiter, cook, bartender, kitchen help), **Kraków**, short shifts and replacements.

## 2. Roles

| Role | What they do in the MVP |
|---|---|
| **Worker** | creates a profile in about 2-3 minutes, sets position(s), area, availability and minimum rate, optionally adds a photo, receives invitations (with push notifications on Android), accepts or declines, sees the employer's contact after accepting |
| **Employer** | registers a company and a location, waits for manual verification, creates requests, searches matching workers, sends invitations, sees the worker's contact after acceptance |

An account has exactly one role. The app asks for it once after registration (iteration 2); it cannot be changed later.

## 3. Glossary

| Term (EN) | Polish UI term | Meaning |
|---|---|---|
| Worker | Pracownik | person looking for shifts |
| Employer / company | Pracodawca / firma | business looking for people |
| Location | Lokal | a venue of a company |
| Request | Zapytanie / zapotrzebowanie | a concrete need: position, date, hours, rate |
| Invitation | Zaproszenie | employer proposes a shift to a worker (`matches.initiated_by = company`) |
| Match | Dopasowanie | row in `matches` with a status |
| Availability status | Status dostępności | `now`, `from_date`, `side_jobs`, `unavailable` |

## 4. Backend contract (summary)

The backend is a Supabase project (Postgres, Auth, RLS). The app talks to it only through `supabase-js`. The backend is **not** part of mobile iterations.

**Auth:** email + password (MVP). New users get a row in `profiles` through a database trigger from `raw_user_meta_data.first_name`.

**Direct table access (subject to RLS), the only cases:** read `profiles` (own row), `consents` (own rows), `cities`, `positions`, `industries`; update the single column `worker_profiles.is_visible`. Everything else goes through RPC functions.

**RPC functions the app calls (40):**

| Area | Functions |
|---|---|
| Onboarding | `complete_onboarding` |
| Worker profile | `get_my_worker_profile`, `save_worker_profile`, `confirm_availability` |
| Company | `get_my_company`, `register_company`, `update_my_company` |
| Requests | `create_request`, `list_my_requests`, `get_my_request`, `cancel_request`, `mark_request_filled` |
| Search and invitations | `search_workers`, `invite_worker`, `dismiss_worker`, `withdraw_invitation`, `list_request_invitations`, `list_request_contacts` |
| Worker invitations | `list_my_invitations`, `get_my_invitation`, `respond_match`, `get_match_contacts` |
| Push | `register_push_token`, `unregister_push_token`, `set_push_enabled` |
| Photo | `set_avatar`, `remove_avatar`, `get_worker_avatars` |
| Legal | `accept_legal` |
| Shifts | `cancel_shift`, `list_my_shifts`, `list_upcoming_shifts` |
| Language | `set_language` |
| Report and block | `block_worker`, `unblock_worker`, `block_company`, `unblock_company`, `list_my_blocks`, `report_worker`, `report_company` |

**Storage:** private bucket `avatars`, read through signed URLs. **Edge Functions:** `push`, called by a database webhook, and `delete-account`, called by the app.

`apply_to_request` still exists in the database but the app does not call it (left callable by decision, review Q-03).

**Key rules the UI must respect:**
- The app changes `matches` only through RPC functions (`invite_worker`, `withdraw_invitation`, `respond_match`, and closing a request).
- Accepting an invitation never fills a request; only the employer closes it.
- Company verification (`companies.verified_at`) is set manually by an administrator. Until then the employer cannot search or invite.
- Another person's phone number is only returned by `get_match_contacts` and `list_request_contacts`, after a match is `accepted` and while the request is not cancelled.
- A location is stored as `POINT(longitude latitude)`; a worker without a location is not found by search.
- An invitation expires after 24 hours, or at the start of the shift if that is sooner. At most 30 invitations per request.

Backend items that iterations depend on are listed in each spec under **Backend prerequisites**. Missing items are reported to the user, not implemented in the app.

## 5. Iteration roadmap

| # | Iteration | Spec | Backend prerequisite | Status |
|---|---|---|---|---|
| 1 | Foundation, registration, login, session | `01-foundation-auth.md` | profile trigger | done |
| 2 | Role choice and consents (terms, privacy, 18+); phone moved to iteration 3 | `02-onboarding-role-consents.md` | migration `20261209060000` | implemented, manual check pending |
| 3 | Worker profile and availability | `03-worker-profile.md` | migration `20261209070000` | implemented, manual check pending |
| 4 | Employer: company, location, "awaiting verification" state | `04-employer-company.md` | migrations `20261209080000`, `20261210010000` | implemented, manual check pending |
| 5 | Employer: create a request | `05-employer-requests.md` | migration `20261209090000` | implemented, manual check pending |
| 6 | Employer: search workers and send invitations | `06-search-and-invitations.md` | migration `20261209100000` | implemented, manual check pending |
| 7 | Worker: invitations inbox, accept or decline; contacts after match | `07-worker-invitations-contacts.md` | migrations `20261209110000`, `20261209120000` | implemented, manual check pending |
| 7.1 | Contact channels: WhatsApp and SMS next to Call and Copy | `07.1-contact-channels.md` | none | implemented, manual check pending |
| 8 | Push notifications (needs a development build) | `08-push-notifications.md` | migrations `20261209120001`, `20261210000000`, Edge Function `push` and webhook | implemented, manual check pending |
| 9 | Worker profile photo (needs a new development build) | `09-worker-photo.md` | migration `20261210210000` | implemented, manual check pending |
| 10 | Account and trust: email codes, legal gate, account deletion, report and block, help | `10-account-and-trust.md` | migration `20261212140000`, functions `delete-account` and `push`, SMTP | implemented, manual check pending |
| 11 | My shifts, cancelling a shift, bottom tabs (needs a new development build) | `11-my-shifts-and-tabs.md` | migrations `20261214080000`, `20261214090000`, updated `push` | implemented and tested |
| 12 | Scheduled jobs, reminders, fresh availability | `12-scheduled-jobs-and-reminders.md` | migrations `20261216090000`, `20261216100000` (needs `pg_cron`), updated `push` | implemented, manual test pending |

Order and content may change. Iterations 2-9 were implemented with automated tests only; their manual checklists are still open.

Not scheduled yet (need a decision): worker browsing requests and applying (`apply_to_request`), ratings, saved workers, chat, subscriptions and payments, social or phone login.

## 6. Out of scope for the MVP

Web app, chat, ratings and reviews, payments and subscriptions, calendar view, saved searches, automatic matching, multi-location management, additional industries, admin panel in the app.

## 7. Decisions log

| Date | Decision |
|---|---|
| 2026-12-08 | One Expo app for both roles; iOS and Android |
| 2026-12-08 | Email and password auth for the MVP; email confirmation and password reset come later |
| 2026-12-08 | Employer sees an "awaiting verification" state until `verified_at` is set |
| 2026-12-08 | i18n from day 0 (Polish and English); light mode only |
| 2026-12-08 | Backend and migrations are kept separate from the mobile specs |
| 2026-12-08 | Testing: first in Expo Go, development builds later (required for push notifications) |
| 2026-12-08 | Each spec includes manual and automated tests (Jest and Maestro) |
| 2026-12-08 | App name: **Staffo** (slug `staffo`) |
| 2026-12-08 | Bundle identifier and Android package: `com.ashmedi.staffo` |
| 2026-12-08 | Expo SDK 58; NativeWind 4.2.7 (Tailwind CSS 3) |
| 2026-12-08 | Registration collects first name only (simple, informal tone); consent checkboxes move to iteration 2 |
| 2026-12-08 | Minimum password length: 8 characters |
| 2026-12-08 | UI language follows the device (Polish or English), falls back to Polish; no in-app language switch yet |
| 2026-12-09 | One role per account, no switching; phone number collected with the worker profile and the company setup, not at onboarding |
| 2026-12-09 | Location is city level (Kraków): the city centre is the point of both workers and venues |
| 2026-12-09 | A match is consent to contact, not a hire: accepting never fills a request; the headcount is a target, not a limit |
| 2026-12-09 | Contact happens outside the app: call, WhatsApp, SMS, copy; no chat |
| 2026-12-09 | Push notifications on Android first; Polish texts only |
| 2026-12-10 | "Sign out" ends the session on this phone only |
| 2026-12-10 | Company managers can view and edit the company, like the owner |
| 2026-12-10 | Worker photo is optional, private storage, no automated moderation |

## 8. Open questions

- Logo and brand colours: a logo image and the lime primary `#D0FE1D` are in use, but `AGENTS.md` and `theme/tokens.js` still call them placeholders. Confirm as final or replace.
- Support e-mail address (`lib/config.ts` still has `support@example.com`).
- Exact legal texts (terms, privacy policy) and where they live.
