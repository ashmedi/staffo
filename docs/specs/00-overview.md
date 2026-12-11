# 00. Product overview and roadmap

Status: draft. Source documents: the original concept document ("Marketplace do szybkiego znajdowania dostępnych pracowników") and the Supabase backend migration `001_mvp_schema.sql` (plus later backend migrations, maintained separately).

## 1. Product in one paragraph

An on-demand workforce marketplace. Workers keep a short profile with skills, location and availability. Employers describe a concrete need (who, where, when, how much) and get a list of matching available workers. They invite them; workers accept or decline; after acceptance both sides can see each other's phone number. A match is only consent to contact, not employment.

First segment: **gastronomy** (waiter, cook, bartender, kitchen help), **Kraków**, short shifts and replacements.

## 2. Roles

| Role | What they do in the MVP |
|---|---|
| **Worker** | creates a profile in about 2-3 minutes, sets position(s), area, availability and minimum rate, receives invitations, accepts or declines, sees the employer's contact after accepting |
| **Employer** | registers a company and a location, waits for manual verification, creates requests, searches matching workers, sends invitations, sees the worker's contact after acceptance |

One user can in principle be both. The app asks for the role after registration (iteration 2).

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

**Tables the app reads or writes directly (subject to RLS):** `profiles`, `private_contacts`, `consents`, `push_tokens`, `industries`, `positions`, `worker_profiles`, `worker_positions`, `worker_weekly_availability`, `companies` (read; update name, tax id, industry), `company_members` (read), `locations`, `requests`, `matches` (read only), `request_dismissals`.

**RPC functions (`supabase.rpc`):** `create_company`, `search_workers`, `invite_worker`, `apply_to_request`, `respond_match`, `get_match_contacts`.

**Key rules the UI must respect:**
- `matches` can only be changed through `invite_worker`, `apply_to_request` and `respond_match`.
- Company verification (`companies.verified_at`) is set manually by an administrator. Until then the employer cannot search or invite.
- A phone number is only returned by `get_match_contacts` after a match is `accepted`.
- A location is stored as `POINT(longitude latitude)`; a worker without a location is not found by search.
- An invitation expires after 24 hours.

Backend items that iterations depend on are listed in each spec under **Backend prerequisites**. Missing items are reported to the user, not implemented in the app.

## 5. Iteration roadmap

| # | Iteration | Spec | Backend prerequisite | Status |
|---|---|---|---|---|
| 1 | Foundation, registration, login, session | `01-foundation-auth.md` | profile trigger | done |
| 2 | Role choice and consents (terms, privacy, 18+); phone moved to iteration 3 | `02-onboarding-role-consents.md` | migration `20261209060000` | implemented, manual check pending |
| 3 | Worker profile and availability | `03-worker-profile.md` | migration `20261209070000` | implemented, manual check pending |
| 4 | Employer: company, location, "awaiting verification" state | `04-employer-company.md` | migration `20261209080000` | implemented, manual check pending |
| 5 | Employer: create a request | `05-employer-requests.md` | migration `20261209090000` | implemented, manual check pending |
| 6 | Employer: search workers and send invitations | `06-...` | `search_workers` finished and tested | implemented, manual check pending |
| 7 | Worker: invitations inbox, accept or decline; contacts after match | `07-...` | `respond_match`, `get_match_contacts` | implemented, manual check pending |
| 7.1 | Contact channels: WhatsApp and SMS next to Call and Copy | `07.1-contact-channels.md` | none | implemented, manual check pending |
| 8 | Push notifications (needs a development build) | `08-push-notifications.md` | migration `20261209120001`, Edge Function `push` and webhook | implemented, manual check pending |
| 9 | Worker profile photo (needs a new development build) | `09-worker-photo.md` | migration `20261210210000` | implemented, manual check pending |

Order and content may change. Each spec is written only after the previous iteration is tested.

Not scheduled yet (need a decision): worker browsing requests and applying (`apply_to_request`), ratings, saved workers, chat, subscriptions and payments, email confirmation, password reset, social or phone login, account deletion.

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

## 8. Open questions

- Logo and brand colours (the tokens in `AGENTS.md` are placeholders).
- Exact legal texts (terms, privacy policy) and where they live.
