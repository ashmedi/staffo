# Staffo MVP: technical report

Date: 2026-12-11. State: commit `4560e6a` (iteration 9, worker photo). The business view is in [mvp-business-report.md](mvp-business-report.md); the detailed code review is in [../review/REPORT.md](../review/REPORT.md).

## 1. Summary

- All iterations in the specs (1-9 and 7.1) are implemented.
- `npx tsc --noEmit`, `npx expo lint` and `npx jest` pass on 2026-12-11: **62 suites, 543 tests**. Jest still warns that a worker process did not exit cleanly (review F-21).
- Only iteration 1 is marked "done". Iterations 2-9 await their manual checklists. No Maestro flow has a recorded run.
- The code matches the specs closely. Intentional differences are now written into the specs; three places where the code falls short of a spec remain open (section 8).
- The last full review predates iteration 9, so **the photo feature has not been reviewed**.

| Size | |
|---|---|
| App source (TS/TSX/JS, without tests) | about 8,600 lines |
| Tests | about 5,200 lines |
| SQL migrations | 13 files, about 1,460 lines |
| Screens | 24 |
| Translation keys | 374 in each of `pl` and `en`, identical sets |

## 2. Stack

| Area | Choice |
|---|---|
| App | Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict |
| Navigation | Expo Router with `Stack.Protected` guards |
| Server state | TanStack Query 5 |
| Forms | React Hook Form + Zod 4 |
| Styling | NativeWind 4.2.7 (Tailwind 3), tokens in `theme/` |
| i18n | i18next, react-i18next, expo-localization |
| Backend | Supabase: Postgres with PostGIS, Auth, RLS, Storage, one Deno Edge Function |
| Tests | Jest (`jest-expo`) + React Native Testing Library; Maestro flows |
| Build | EAS, profiles `development`, `preview`, `production` |

## 3. Architecture

```
app/ (thin routes) → features/<x>/components → hooks.ts (TanStack Query) → api.ts → Supabase
                                               schemas.ts (Zod)  mappers.ts / errors.ts (pure)
```

Features: `auth`, `onboarding`, `profile`, `catalog`, `worker`, `employer`, `requests`, `matching`, `invitations`, `push`, `avatars`. Supabase is called only from `features/*/api.ts` (plus client setup in `lib/supabase.ts`).

### Routing

The root layout computes one "area" and only that route group is reachable. The decision is a pure function, `resolveArea` (`features/auth/resolveArea.ts`).

| Condition | Area |
|---|---|
| No session | `(auth)` |
| Profile missing or failed to load | error view with retry and sign out |
| No role | `(onboarding)` |
| Worker without a profile | `(worker-setup)` |
| Employer without a company | `(employer-setup)` |
| Employer not verified | `(awaiting-verification)` |
| Otherwise | `(app)`, with role-specific screens guarded again in `app/(app)/_layout.tsx` |

On Android, a one-time notification prompt, `(notifications)`, comes before the last two areas.

### Patterns used throughout

- **Writes are server functions.** The backend validates and returns stable error codes; each feature maps them to translation keys in `errors.ts`.
- **Reads are validated at runtime** with Zod (all `jsonb` results).
- **No double submit:** a synchronous ref lock plus a disabled button on the forms.
- **Optimistic updates with rollback:** visibility switch, dismiss worker, push switch.
- **Freshness without polling:** refetch on focus, pull-to-refresh, app foreground and incoming push.
- **Session hygiene:** the query cache is cleared whenever the account ends or changes; any session error signs out.

## 4. Backend

### Data model

| Group | Tables |
|---|---|
| Accounts | `profiles`, `private_contacts`, `consents`, `push_tokens` |
| Catalogue | `industries`, `positions`, `cities` |
| Worker | `worker_profiles`, `worker_positions`, `worker_weekly_availability` |
| Company | `companies`, `company_members`, `locations` |
| Marketplace | `requests`, `matches`, `request_dismissals` |
| Delivery | `notifications` (queue), Storage bucket `avatars` |

`matches` is one table for the whole relation between a request and a worker, unique per pair, with statuses `pending`, `accepted`, `declined`, `withdrawn`. "Expired" and "cancelled" are computed when read; there are no scheduled jobs.

### Access model

- RLS is enabled on the tables; client write grants were removed iteration by iteration.
- The app calls **28 RPC functions** (list in [the overview](../specs/00-overview.md)), written as `security definer` with an empty `search_path`.
- The one direct write from the app is `worker_profiles.is_visible`.
- Phone numbers live in a separate table and reach another user only through two functions that require an accepted match.
- Photos are in a private bucket; the app uses signed URLs valid for one hour.
- Only the publishable key is in the app; `lib/env.ts` rejects a secret key.

### Matching

`private.matching_workers` is the single source for both search and invite, so an employer cannot invite someone the search would not return. Filters: visible and not unavailable; position and minimum experience; availability on the start date (Europe/Warsaw); minimum rate not above the offer; PostGIS distance; not dismissed or already matched; no overlapping accepted shift. Order: latest availability confirmation, then experience; limit 50.

### Push pipeline

```
match/request change → trigger → notifications row → database webhook → Edge Function `push` → Expo → FCM → phone
```

The payload carries only `kind`, `match_id`, `request_id`. The app registers the Expo token through an RPC, removes it at sign-out, and deletes the device registration while signed out.

### Migrations

| Migration | Content |
|---|---|
| `20261204161446` | Initial schema and RLS |
| `20261206091553` | Profile trigger |
| `20261209060000` | Role and onboarding |
| `20261209070000` | Worker profile, cities |
| `20261209080000` | Company registration |
| `20261209090000` | Requests |
| `20261209100000` | Search and invitations |
| `20261209110000` | Invitation responses and contacts |
| `20261209120000` | Accepting no longer fills a request |
| `20261209120001` | Push tokens, queue, triggers |
| `20261210000000` | Grants for the push function |
| `20261210010000` | Manager access to the company |
| `20261210210000` | Worker photo |

The changelog records the last three as applied to the hosted project. Whether the hosted database has all the others was not checked.

## 5. What was done, by iteration

| # | Delivered | Status in spec | Differences from the original spec |
|---|---|---|---|
| 1 | Foundation, register, login, persisted session | Done | Logo image instead of text; tokens in `.js`; sign-out is this device only |
| 2 | Role choice, consents, draft legal screens | Manual check pending | Separate "read" buttons instead of inline links |
| 3 | Four-step worker wizard, home, edit, visibility, confirm availability | Manual check pending | `not_a_worker` shown as a banner (gap) |
| 4 | Company wizard, awaiting verification, edit with locked name and NIP | Manual check pending | NIP input more lenient; managers have access |
| 5 | Create, list, view, close, "create similar" | Manual check pending | Load errors offer retry; no automatic fill |
| 6 | Search, invite, dismiss, withdraw | Manual check pending | Only search and invite require a verified company |
| 7 | Worker inbox, accept or decline, contacts both ways | Manual check pending | Accepting never fills the request; one error message not shown (gap) |
| 7.1 | WhatsApp and SMS buttons | Manual check pending | Recorded in the spec |
| 8 | Android push, prompt, settings, deep links | Manual check pending | Extra modules; wrong-role tap does not open home (gap) |
| 9 | Photo upload, avatar for employers | Manual check pending | Centre crop; bytes taken from the image manipulator |

## 6. Quality

- **Tests** cover schemas, mappers, error mapping, hooks with cache behaviour, screens and route guards.
- **Weak spot:** `api.ts` modules are mocked everywhere, so a wrong RPC name or argument is caught only by TypeScript (F-49).
- **SQL, RLS, Storage policies and the Edge Function have no automated tests in this repository.** This is the largest untested area, and it is where the privacy rules live.
- **No CI.**
- Coverage was about 84% of statements at the 2026-12-10 review; not re-measured.

Confirmed on a phone according to the changelog and spec 01: iteration 1 flows, keyboard handling, the push loop fix and push revocation at sign-out. A first phone test of the photo found and led to a fix for a broken upload.

## 7. Build and run

1. `.env.local` with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` (see `.env.example`).
2. `npm install`, then `npx expo start`. Expo Go works for everything except push; iteration 9 added native modules and its spec requires a **new development build**: `eas build --profile development --platform android`.
3. Backend: apply the migrations in order, deploy `push` with `--no-verify-jwt`, set `EXPO_ACCESS_TOKEN` and `PUSH_WEBHOOK_SECRET`, create the database webhook (spec 08, section 4).
4. Android builds need `google-services.json` locally, or the `GOOGLE_SERVICES_JSON` file variable on EAS.

## 8. Open issues

### Fix before testers

| ID | Severity | Problem |
|---|---|---|
| F-08 | Medium | `SUPPORT_EMAIL` is `support@example.com` (`lib/config.ts`) |
| F-42 | Medium | Settings button uses size classes that do not exist (`h-11 w-11`, `text-2xl`), so its touch target is tiny. `StatusView` has the same problem with `h-16 w-16` |
| F-43 | Medium | Selected cards, chips and checkboxes are marked mainly by lime on white (contrast 1.17:1) |
| F-27 | Medium | Lists render every item inside a `ScrollView` instead of `FlatList` |

### Spec gaps (kept open in the specs)

| ID | Spec | Gap |
|---|---|---|
| F-09 | 03 §5 | `not_a_worker` should be an error view |
| F-10 | 07 §5 | "Contact unavailable" message is never displayed |
| F-46 | 08 §5.6 | A notification with a wrong role or bad data should open home |

### Worth doing next

- A failed background refresh replaces loaded content with an error on several screens (F-33).
- Edge Function ignores database errors, does not check receipts, does not retry and can send twice (F-47, F-48).
- Set `android.allowBackup: false` and block unused permissions (F-29, F-30).
- Backend hardening: direct inserts into `consents` (F-31), no length limit on `first_name` (F-32).
- Remove unused dependencies `expo-symbols`, `expo-web-browser` (F-38).

The other low findings are in the review report. Its documentation findings about the specs (F-11, F-15, F-22, F-23, F-24) are addressed by the 2026-12-11 spec update, except the old path in an SQL comment (part of F-24). The review report's status column was not changed.

### Noticed during this pass

- `profiles.avatar_path` from the initial schema is unused (the photo lives in `worker_profiles.avatar_path`) but still writable by the client. Consider dropping it.
- `dismiss_worker`, `withdraw_invitation` and `list_request_invitations` check company membership but not verification. Low risk, since only a verified company can create requests; the spec now says what the code does.

## 9. Scaling limits

| Limit | Where |
|---|---|
| 200 newest requests, 100 newest invitations; older ones disappear even if still active | `list_my_requests`, `list_my_invitations` |
| 50 search results, no pagination | `search_workers` |
| City centre as the only coordinate | `cities` |
| Push is one webhook call per row, fire and forget | Edge Function |
| Company verification and moderation by SQL | Operations |

## 10. Recommended order of work

1. Commit iteration 9.
2. Fix F-08, F-42, F-43.
3. Run the manual checklists on a new development build, including the Storage access checks in spec 09.
4. Add CI (type check, lint, Jest).
5. Add automated tests for RLS and the RPC functions.
6. Before public release: account deletion (including stored photos), password reset, e-mail confirmation, crash reporting.

## 11. How this report was produced

Reading the specs, app source, migrations and Edge Function, and running type check, lint and Jest. **Not done:** running the app on a device or emulator, executing SQL against a database, running Maestro, or an EAS build. Review findings listed as open were taken from the 2026-12-10 review; F-08, F-09, F-10, F-27, F-42, F-43 and F-46 were re-confirmed in the current code.
