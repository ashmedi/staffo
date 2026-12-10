# Staffo review report: phases 1 to 3

Date: 2026-12-10 (third run). Branch `main`, commit `4263857`. Scope: Phase 1 (baseline), Phase 2 (spec conformance, iterations 1-8 including 7.1) and Phase 3 (backend contract). Phases 4-10 were **not** run. This run changed only the two files in `docs/review/`. Raw command output: `docs/review/commands.txt`.

The first run (commit `29b9323`) found F-01 to F-22 and Q-01 to Q-04; F-01 to F-07 have since been fixed. Since the second run (commit `3b9ebcb`) the backend moved from `backend/` to `supabase/` with the files unchanged, one grant migration was added, and `supabase/` was excluded from type check and lint. No app code, test, translation or spec requirement changed. In this run all Phase 1 commands and the scripted Phase 2 checks (translations, spec strings, testIDs) were run again, the database calls, direct writes and grants were checked again, and the new migration was compared with the Edge Function. The manual reading behind the conformance matrix and the Zod/SQL comparison comes from the first run.

## 1. Summary

| Severity | Open | Fixed |
|---|---|---|
| Blocker | 0 | 1 |
| High | 0 | 1 |
| Medium | 1 | 5 |
| Low | 15 | 1 |
| Question | 0 | 3 (+1 won't fix) |

**Verdict: ready for testers after fixes.** One small fix is left that testers would hit (F-08, the placeholder support address). All automated checks pass and the backend contract matches. The largest risk is what nobody has checked yet: according to the spec status lines, iterations 2-8 have never been verified on a device, no Maestro run is recorded for any iteration, and no EAS build has been run with the new configuration.

**Most important open problems**

1. **F-08 (Medium):** unverified employers are told to write to `support@example.com`.
2. **F-24 (Low):** spec setup steps point to the old backend folder and miss the new grant migration.
3. **F-13 (Low):** Maestro flows would stop at the notification prompt on a development build.

## Baseline (Phase 1)

Installed versions (lock file): Expo 58.1.2, React Native 0.88.2, React 19.3.0, Expo Router 58.0.35, Supabase JS 2.120.0, TanStack Query 5.108.7, NativeWind 4.2.7, Tailwind 3.4.19, i18next 27.2.11, Jest 30.5.2, expo-notifications 58.1.11, Zod 4.6.7, React Hook Form 7.93.0, TypeScript 6.0.3. Node v26.14.0.

| Command | Result |
|---|---|
| `npx tsc --noEmit` | Pass |
| `npx expo lint` | Pass |
| `npx jest --no-cache --coverage` | Pass: 54 suites, 473 tests (open-handle warning, F-21) |
| `npx expo-doctor` | Pass, 20/20 |
| `npx expo install --check` | Pass |
| `npm audit --omit=dev` | 20 moderate (F-20) |

**Coverage:** 81.8% statements, 77.4% branches, 74.3% functions, 83.8% lines.

| Folder | Statements / lines % |
|---|---|
| `lib` | 100 / 100 |
| `features/worker` | 99 / 99 |
| `features/worker/components` | 85 / 86 |
| `features/catalog` (+ `components`) | 100 / 100 (80 / 78) |
| `features/invitations` (+ `components`) | 79 / 81 (95 / 97) |
| `features/matching` (+ `components`) | 72 / 74 (92 / 94) |
| `features/requests` (+ `components`) | 76 / 76 (87 / 88) |
| `features/push` (+ `components`) | 78 / 80 (92 / 97) |
| `features/onboarding` (+ `components`) | 81 / 92 (83 / 85) |
| `features/employer` (+ `components`) | 68 / 70 (81 / 82) |
| `features/auth` (+ `components`) | 82 / 84 (85 / 86) |
| `features/profile` (+ `components`) | **10 / 11** (75) |
| `components/ui` | 83 / 84 |
| `i18n` | 67 / 80 |
| `app` and route groups | mostly 79-100; `(app)/company` and `(app)/profile` **0** |

**Without own tests:** `features/catalog`, `features/profile`, the screens `app/(app)/profile/edit.tsx` and `app/(app)/company/edit.tsx`. The `api.ts` files are almost entirely mocked, so no automated test checks the RPC names and arguments; TypeScript does.

**Maestro:** flows exist for every iteration 1-7 that requires one. None was run (needs a device).

## 2. Findings

File and line references of fixed findings point to commit `29b9323`.

| ID | Severity | Area | Where (file:line) | Problem | Evidence or spec reference | Proposed fix | Effort | Status |
|---|---|---|---|---|---|---|---|---|
| F-01 | Blocker | Tests | `__tests__/employer-wizard.test.tsx:42`, `__tests__/worker-wizard.test.tsx:45` | Both tests exceed the 5000 ms timeout on a cold cache. They are timeouts, not failed assertions. | `commands.txt`: fails with `--no-cache`, passes warm. AGENTS.md "All must pass". Review rule: a test failure is a Blocker. | Raise the timeout for these suites (or `testTimeout` globally). | S | Fixed: `testTimeout` 60 s; cold-cache run passes |
| F-02 | High | Session, cache | `features/auth/AuthProvider.tsx:21-23`, `features/auth/hooks.ts:29`; keys in `features/worker/hooks.ts:9`, `employer/hooks.ts:8`, `requests/hooks.ts:9`, `invitations/hooks.ts:9` | The query cache is cleared only inside `useSignOut`. If Supabase ends the session itself (refresh token revoked or expired), the cache stays. The keys `['workerProfile']`, `['myCompany']`, `['requests']`, `['invitations']` have no user id, so the next account on the phone can be shown the previous account's data (including their phone number) until a refetch. | Code reading; **not reproduced**. If reproduced it meets the Blocker definition (data leak). Phase 4 should confirm. | Clear the query cache in the auth listener on `SIGNED_OUT` or when the user id changes. | S | Fixed: `AuthProvider` clears the cache when the account ends or changes (tested; not on a device) |
| F-03 | Medium | Push | `features/push/components/PushController.tsx:36-41`, `54-62` | A tap while not ready returns without clearing the stored response. When the user later signs in, the "closed app" effect reads it and navigates. | Spec 08 §5.6: "If the user is signed out, ignore the target". The existing test covers only the moment of the tap. | Clear the response when the user is signed out (but keep it while the session is still loading). | S | Fixed: signed-out taps are discarded (tested; not on a device) |
| F-04 | Medium | Error handling | `lib/queryClient.ts:4-9`; all `useQuery` hooks | Only mutation `onError` handlers sign out on `not_authenticated` / 401. A failing read just shows an error view with a retry that cannot succeed. | Error tables of specs 03-07: "`not_authenticated` or status 401: sign the user out". | One `QueryCache` `onError` that signs out for these errors. | S | Fixed: `useSignOutOnSessionError` |
| F-05 | Medium | Matching | `features/matching/components/WorkersList.tsx:57-58`; `features/matching/hooks.ts:58-70` | When Invite or Dismiss fails with `request_not_found`, only a message is shown; the user stays on the screen of a request that does not exist. | Spec 06 §5: "go back to the requests list". The withdraw path does this (`InvitationsSection.tsx:51`). | In the `catch`, `router.replace('/')` when `notFound`. | S | Fixed: returns to the requests list |
| F-06 | Medium | Matching | `features/matching/components/WorkersList.tsx:112-128` | Any failed refetch (for example pull-to-refresh offline) replaces the already loaded list with a full error view, because `search.isError` is checked even when data exists. | Spec 06 §5: network failure, "message, keep the screen". | Show the error view only when there is no data; otherwise an inline message. | S | Fixed: list kept, message shown |
| F-07 | Medium | Build config | `app.json:24`; repository root | `app.json` points to `./google-services.json`, which is untracked and not in `.gitignore`. The message of commit `d22cc7c` says it adds the file, but it does not. A fresh clone cannot build Android. | `git status`: `?? google-services.json`. Spec 08 §4 step 4 puts it in the root and says only not to commit *service account* keys. | Decide: commit it (usual for this client config file), or ignore it and provide it as an EAS file secret. | S | Fixed: file ignored, `app.config.js` reads `GOOGLE_SERVICES_JSON` (no EAS build run yet) |
| F-08 | Medium | Config | `lib/config.ts:2` | `SUPPORT_EMAIL` is still `support@example.com`; unverified employers who write to it reach nobody. | Spec 04 status line: "must be replaced". | Put in the real address before testers. | S | Open |
| F-09 | Low | Worker | `features/worker/errors.ts:49-50` | `not_a_worker` is shown as a banner on the form. | Spec 03 §5: "error view". | Show the error view. | S | Open |
| F-10 | Low | Invitations | `features/invitations/components/InvitationDetails.tsx:104`, `199` | On `contact_unavailable` the contact card disappears silently; `invitations.errors.contactUnavailable` is mapped but never displayed. | Spec 07 §5 gives this code that message key. | Show the message where the card was. | S | Open |
| F-11 | Low | Test ids | `features/invitations/components/InvitationDetails.tsx:122-126` | testID `invitation-confirm` does not exist (native `Alert` buttons cannot have one). The Maestro flow taps by text. | Spec 07 §8. | Record the deviation in the spec. | S | Open |
| F-12 | Low | Push | `features/push/hooks.ts:86-101` | If the user grants permission in the phone settings and returns, the token is not registered until the app restarts: the effect does not re-run on foreground. | Spec 08, settings flow; code reading, not verified on a device. | Re-check permission when the app becomes active. | S | Fixed: the token is registered on return to the app (tested; not on a device) |
| F-13 | Low | Maestro | `.maestro/README.md` ("Run against a development build"), all flows that sign in | On an Android development build the notification prompt appears after onboarding or sign-in; no flow dismisses it, so they would stop there. | `app/_layout.tsx:62-64`. Not run. | Add an optional "Nie teraz" step to the flows. | S | Open |
| F-14 | Low | Maestro | `.maestro/employer-sees-contact.yaml:29` | Stale comment: says the request moves to the archive when the last place is taken. That behaviour was removed. | Spec 07 §9 "Filling" (changed 2026-12-09). | Update the comment. | S | Open |
| F-15 | Low | Docs | `docs/specs/00-overview.md:3`, `:40` | Overview is out of date: lists `create_company` (replaced in iteration 4), describes direct table writes that no longer happen, status "draft". | Migrations `...080000` onwards. | Update the overview. | S | Open |
| F-16 | Low | Maintainability | `WorkerHome.tsx:18` and `WorkerCard.tsx:12` (`statusColor`); `WorkerHome.tsx:143-148` (repeats `usePositionLabel`) and `:35-36` (repeats `formatDateTime`); `employer/components/CompanyWizardStep.tsx:58` (uses `worker.setup.next`); `WizardStep.tsx` / `CompanyWizardStep.tsx`; `matching/schemas.ts:34` and `invitations/schemas.ts:8` (two `invitationStatuses`) | Leftover duplication and cross-feature imports from building iteration by iteration. | Phase 2 cross-iteration check. | Consolidate when next touching these files. | M | Open |
| F-17 | Low | i18n | `i18n/locales/pl.json`, `en.json`: `home.subtitle` | Unused key. | No reference in `app`, `features`, `components`. | Delete. | S | Open |
| F-18 | Low | Validation | `employer/api.ts:21`, `requests/api.ts:27`, `matching/api.ts:23`, `catalog/api.ts:5-18`, `profile/api.ts`, `push/api.ts:29-32` | The three id-returning RPCs and the table selects are not validated at runtime (generated types only). All `jsonb` results are. | Review Phase 3: RPC results validated with Zod. | Optional: `z.string()` on the ids. | S | Open |
| F-19 | Low | Validation | `features/worker/schemas.ts:105`, `features/employer/schemas.ts:67` | Zod requires `city_id` (worker) and `tax_id` (company), but both columns are nullable. A row created outside the RPCs would make the whole profile or company fail to load. | Schema in `supabase/migrations/`. | Make the columns `not null` in the backend (see section 4). | S | Open |
| F-20 | Low | Dependencies | `package-lock.json` | `npm audit --omit=dev`: 20 moderate, all through `glob` and `minimatch` in build and test tooling. The offered fixes are breaking downgrades. | `commands.txt`. | Do not force-fix; revisit on the next SDK patch. | S | Open |
| F-21 | Low | Tests | Jest run | "A worker process has failed to exit gracefully": some test leaves a timer or handle open. | `commands.txt`. | Find it with `--detectOpenHandles`. | S | Open |
| F-22 | Low | Spec drift | `theme/tokens.js`; `features/push/components/PushController.tsx` | Tokens are in `.js` (spec 01 says `tokens.ts`); push listeners are in `PushController`, not `navigation.ts` (spec 08 §5.7). Both work. | Specs 01 and 08. | Update the specs. | S | Open |
| F-23 | Low | Spec drift | `docs/specs/08-push-notifications.md:53` | Setup step 4 still says to set `googleServicesFile` in `app.json`. The path now comes from `app.config.js`, the file is gitignored, and EAS builds need the `GOOGLE_SERVICES_JSON` file variable. | `app.config.js`, `.gitignore`, `docs/specs/CHANGELOG.md`. | Update step 4. | S | Open |
| F-24 | Low | Spec drift | `docs/specs/02`-`08` (setup sections, e.g. `08-push-notifications.md:22-23`), `supabase/migrations/20261209120001_push_notifications.sql:3` | The specs and one SQL comment still point to `backend/`, which no longer exists. Spec 08 also names the push migration `20261209120000_...` (it is `...120001`) and does not list the new grant migration `20261210000000`, without which notifications stay `pending`. | `git grep backend/`; `docs/specs/CHANGELOG.md:6`. | Update the paths and add the grant migration to the spec 08 setup. The SQL comment is a backend change. | S | Open |
| Q-01 | Question | Requests | `features/requests/components/RequestDetails.tsx:33-45` | A network error shows "Request not found" with only Back. This follows spec 05 §3.4 ("`null` or an error"), but misleads offline users. Should errors get a retry view instead? | Spec 05 §3.4. | If yes: separate error state with "Try again". | S | Fixed: error view with retry; a failed refresh keeps the request (tested; not on a device) |
| Q-02 | Question | Push settings | `features/push/components/SettingsScreen.tsx:69` | After "Nie teraz" the switch shows ON although the phone permission was never granted, so no pushes arrive. This follows the spec literally (the switch reflects `profiles.push_enabled`). Should it show OFF until permission is granted? | Spec 08, settings screen. | Your decision. | S | Fixed: the switch is on only with permission granted (tested; not on a device) |
| Q-03 | Question | Backend | `supabase/migrations/20261204161446_initial_schema.sql:194`, `:330` | `apply_to_request` is still callable by any signed-in user, although workers applying is out of scope. An application would appear to the employer as a pending row that no UI can answer. Revoke it for now? | Spec 07 §4. | Backend: revoke `execute`. | S | Won't fix (user decision, 2026-12-10) |
| Q-04 | Question | Backend | `supabase/migrations/20261209080000_employer_company.sql:108-124` vs `...090000_requests.sql:47-49` | `get_my_company` and `update_my_company` accept only the owner, `create_request` any member. A manager would be sent to company setup. Not reachable today (no way to add managers). Intended? | Spec 04 §4. | Decide before adding managers. | S | Fixed: migration `20261210010000`, applied (reported by the user) |

## 3. Spec conformance matrix

**Pass** means confirmed by code reading, SQL reading and/or automated tests. It does not mean tried on a device. **Not verified** means it needs a device or a live database.

### General checks (all iterations)

- **i18n:** `pl.json` and `en.json` have identical key sets (358 each, counting every item of the legal text arrays). 159 of 162 spec string rows match exactly in both languages. The other 3 (`employer.home.comingSoon`, `requests.details.soon`, `matching.invitations.contactSoon`) were removed on purpose by later iterations.
- **Legal text:** matches spec 02 appendix A in both languages.
- **testIDs:** all listed ids exist, except `invitation-confirm` (F-11). `contact-call` and `contact-copy` carry a suffix, as spec 07.1 documents.
- **Required Jest tests:** present for every iteration.
- **Query keys:** match the specs.
- **Out of scope:** no scope creep found (no swipe, applying to requests, polling, location, photos, badges or notification actions).
- **Decisions tables:** reflected in the code; no contradiction found.
- **Superseded behaviour:** "coming soon" captions, the old request details route and auto-fill were removed. Only stale comments and docs remain (F-14, F-15).

### Iteration 1: foundation and auth

| # | Criterion | Result | Reason |
|---|---|---|---|
| 1 | Register, land on home with first name | Not verified | Spec records a manual pass; the flow now goes through onboarding |
| 2 | Sign out and in | Not verified | Spec records a manual pass |
| 3 | Session survives restart | Not verified | Spec records a manual pass |
| 4 | Route guards | Pass | Navigation tests |
| 5 | Validation and mapped errors inline | Pass | Form, schema and error tests |
| 6 | Language switching, no hard-coded strings | Not verified | Key sets complete; device switch not tried, no exhaustive scan for literals |
| 7 | Loading state, no double submit | Pass | `RegisterForm` test |
| 8 | Keyboard never covers fields | Not verified | Device |
| 9 | No secrets; `.env.local` ignored | Pass | Ignored; no secret key in tracked files (history is Phase 4) |
| 10 | tsc, lint, Jest pass | Pass | tsc, lint, Jest pass |
| 11 | Maestro flow passes | Not verified | Not run |

### Iteration 2: onboarding

| # | Criterion | Result | Reason |
|---|---|---|---|
| 1 | New user on step 1, cannot reach app | Pass | Navigation tests |
| 2 | Finish shows home with role label | Pass | Since iterations 3 and 4 it continues into profile or company setup first |
| 3 | Role set, three consent rows | Not verified | SQL function does it; live database not checked |
| 4 | Kill mid-onboarding returns to step 1 | Not verified | Device |
| 5 | User with a role never sees onboarding | Pass | `resolveArea` tests |
| 6 | Finish disabled, no double submit or duplicates | Pass | Test; SQL refuses a second call |
| 7 | Legal screens, draft, translated | Pass | Test and text comparison |
| 8 | Role written only via RPC | Pass | Code search |
| 9 | Error view with retry and sign out | Pass | Tests |
| 10 | Translations complete | Pass | Key parity |
| 11 | Checks and Maestro pass | Partial | Automated checks pass; Maestro not run |

### Iteration 3: worker profile

| # | Criterion | Result | Reason |
|---|---|---|---|
| 1 | Worker sent to wizard, employer never | Pass | Tests |
| 2 | "Next" blocked until valid, inline errors | Pass | Wizard and schema tests |
| 3 | Values kept, nothing saved early | Pass | Wizard tests |
| 4 | Database rows after Finish | Not verified | SQL matches; live database not checked |
| 5 | Kill mid-wizard | Not verified | Device |
| 6 | Date, weekday, phone, length rules | Pass | Schema tests |
| 7 | Visibility switch, optimistic with rollback | Pass | Code reading (`worker/hooks.ts:46-67`) |
| 8 | Confirm availability; hidden when unavailable | Pass | Code reading (`WorkerHome.tsx:95-113`) |
| 9 | Edit replaces data, keeps visibility | Not verified | Needs live database |
| 10 | Only `is_visible` written directly | Pass | The only direct write in the app |
| 11 | Phone not on summary or in logs | Pass | Code search |
| 12 | Translations; small-phone layout | Not verified | Translations complete; layout needs a device |
| 13 | Checks and Maestro pass | Partial | Automated checks pass; Maestro not run |

Also: error table row `not_a_worker` is Partial (F-09).

### Iteration 4: employer company

| # | Criterion | Result | Reason |
|---|---|---|---|
| 1 | Employer sent to wizard, worker never | Pass | Tests |
| 2 | "Next" blocked; NIP checksum | Pass | Tests |
| 3 | Values kept, nothing saved early | Pass | Wizard tests |
| 4 | Database rows; awaiting screen | Not verified | SQL matches; live database not checked |
| 5 | Kill mid-wizard | Not verified | Device |
| 6 | Unverified: only awaiting and edit | Pass | Navigation tests |
| 7 | Moves on after verification | Not verified | Button, pull-to-refresh and foreground refetch are implemented |
| 8 | Name and NIP locked when verified | Pass | `CompanyForm` tests |
| 9 | No direct company writes | Pass | Code search |
| 10 | No phone on summary cards or logs | Pass | Code search |
| 11 | Translations; layout | Not verified | Layout needs a device |
| 12 | Checks and Maestro pass | Partial | Automated checks pass; Maestro not run |

### Iteration 5: requests

| # | Criterion | Result | Reason |
|---|---|---|---|
| 1 | Employer sees section; worker redirected | Pass | Navigation tests |
| 2 | Correct row for each cooperation type | Not verified | Mapper tests and SQL agree; live database not checked |
| 3 | Next-day end and hint | Pass | Tests |
| 4 | Form validation | Pass | Schema and form tests |
| 5 | Lands on details; appears in Active | Pass | Form and list tests |
| 6 | Filled and cancel with confirmation, only when open | Pass | Tests; SQL enforces |
| 7 | Past start shown as expired | Pass | SQL computes it; UI tests |
| 8 | "Create similar" prefill | Pass | Tests |
| 9 | "Find workers" disabled | Pass | Superseded by iteration 6 |
| 10 | No direct `requests` writes | Pass | Code search |
| 11 | Translations; keyboard layout | Not verified | Device |
| 12 | Checks and Maestro pass | Partial | Automated checks pass; Maestro not run |

### Iteration 6: search and invitations

| # | Criterion | Result | Reason |
|---|---|---|---|
| 1 | Button state; matching workers in order | Pass | Tests; ordering in SQL |
| 2 | Card fields; no distance, phone, percentage | Pass | `WorkerCard` tests |
| 3 | Invite removes card, shows pending with expiry | Pass | Tests; SQL sets the earlier of 24 h and start |
| 4 | Dismiss, with rollback | Pass | Hook tests |
| 5 | Invited, dismissed, overlapping never listed | Pass | SQL reading; not run live |
| 6 | Withdraw; expired has no actions | Pass | Tests |
| 7 | Pull-to-refresh shows the response | Not verified | Live database |
| 8 | "No longer open" state | Pass | Tests |
| 9 | 31st invitation refused | Pass | SQL limit and client message |
| 10 | No phone numbers | Pass | For search; accepted rows show phones since iteration 7 |
| 11 | No direct `matches` / `request_dismissals` writes | Pass | Code search; SQL revokes dismissals |
| 12 | Translations; small phone | Not verified | Layout needs a device |
| 13 | Checks and Maestro pass | Partial | Automated checks pass; Maestro not run |

Also: the error handling rows that were Partial (F-05, F-06) are fixed.

### Iteration 7: worker invitations and contacts

| # | Criterion | Result | Reason |
|---|---|---|---|
| 1 | Own invitations, sorted, history | Pass | Tests; SQL filter |
| 2 | All details, no phone before accepting | Pass | Tests |
| 3 | Confirm, contact, Call and Copy work | Not verified | Tests pass; dialer and clipboard need a device |
| 4 | Decline is final, moves to History | Pass | Tests; SQL |
| 5 | Refusals show message and real state | Pass | Error tests; refetch in `onSettled` |
| 6 | Accepting never closes the request | Pass | Migration `...120000` |
| 7 | Employer sees name, phone, "n z N" | Pass | Tests |
| 8 | Cancelled: no contact on either side | Pass | Tests; SQL |
| 9 | No access to others' invitations | Pass | SQL returns null; navigation tests |
| 10 | Refresh on focus, pull, foreground | Pass | Code and focus wiring test |
| 11 | No direct `matches` writes | Pass | Code search |
| 12 | Phones not logged or persisted | Pass | Code search; memory cache only |
| 13 | Translations; small phone | Not verified | Layout needs a device |
| 14 | Checks and Maestro pass | Partial | Automated checks pass; Maestro not run |

### Iteration 7.1: contact channels

| # | Criterion | Result | Reason |
|---|---|---|---|
| 1 | Four actions for both sides | Pass | Tests |
| 2 | Exact URLs | Pass | `contactLinks` tests |
| 3 | Malformed number keeps only Copy | Pass | Tests |
| 4 | Open failure shows message | Pass | Tests |
| 5 | No phone in logs | Pass | Test and code search |
| 6 | Translations; buttons wrap | Not verified | Layout needs a device |
| 7 | Checks pass | Pass | tsc, lint, Jest pass |

### Iteration 8: push notifications

| # | Criterion | Result | Reason |
|---|---|---|---|
| 1 | Prompt once; token registered | Not verified | Prompt tests pass; token row needs a device |
| 2 | Setup stages work on a phone | Not verified | Device |
| 3 | Invite produces a push | Not verified | SQL trigger present |
| 4 | Accept and decline notify all members | Not verified | SQL trigger loops over members |
| 5 | Withdraw and cancel notify | Not verified | SQL: closing withdraws pending, cancel notifies accepted |
| 6 | Tap opens the right screen | Not verified | Tests pass, including signed-out taps (F-03 fixed); needs a device |
| 7 | Switch and blocked hint | Not verified | Tests pass; see F-12, Q-02 |
| 8 | Sign-out removes token; token moves between users | Not verified | Code and SQL do this; removal is best effort (3 s) |
| 9 | No sensitive data in pushes; token never logged | Pass | Function payload and code search |
| 10 | No direct `push_tokens` / `notifications` writes | Pass | Code search; SQL revokes |
| 11 | No crash on emulator or iOS | Not verified | Guard is tested |
| 12 | Checks pass | Pass | tsc, lint, Jest pass |

## 4. Backend contract (Phase 3) and backend questions

**Result: no mismatch that breaks the app.** The new migration `20261210000000_push_service_role_grants.sql` grants exactly what the `push` function uses: select and update on `notifications`, select and delete on `push_tokens`. Direct reads by the app (`cities`, `positions`, `industries`, `profiles`) have explicit grants to `authenticated`.

| Check | Result |
|---|---|
| Every `rpc` / `from` target exists | Pass |
| `types/database.ts` vs migrations | All 26 public functions match in name, argument names and return type. Hand editing cannot be ruled out without regenerating from a database |
| Zod schemas vs SQL JSON | Match for worker profile, company, request, search results, invitations (both sides), contacts. Nullability gaps: F-19 |
| Error codes | The app handles the codes the SQL raises. Unmapped, both falling to "unknown": `legal version required` (cannot happen from this app), `no_worker_profile` (matches spec 03) |
| Direct writes | One: `worker_profiles.is_visible` (`features/worker/api.ts:30`), allowed by spec 03 |
| Supabase calls only in `features/*/api.ts` | Pass (`lib/supabase.ts` creates the client and controls token refresh) |
| Type casts | `features/worker/api.ts:18` and `features/requests/api.ts:25`, because generated types mark nullable parameters as required. The `as unknown as` in the first disables argument checking for that call |

**What the app relies on that the backend does not fully guarantee**

- `list_my_requests` returns the 200 newest and `list_my_invitations` the 100 newest by creation time. Older ones silently disappear, even if still open or pending.
- `get_match_contacts` can return an empty list when no company member has a phone.
- `save_worker_profile` does not limit `available_from` to today..+1 year; only the client does.

**Requested backend changes or decisions** (nothing was changed)

1. `worker_profiles.city_id` and `companies.tax_id`: set `not null` after checking existing rows (F-19).
2. ~~Revoke `apply_to_request`~~: left callable by user decision (Q-03).
3. ~~Apply `20261210010000_company_manager_access.sql`~~: applied (Q-04).
4. Optional: enforce the `available_from` range in `save_worker_profile`.

5. Cosmetic: fix the old `backend/` path in the comment of `20261209120001_push_notifications.sql` (F-24).

**Q-04: managers can view and edit the company** (decided 2026-12-10): written as `supabase/migrations/20261210010000_company_manager_access.sql`, on the user's request. Applied by the user; behaviour not verified.

For Phase 4 (noticed, not assessed): `authenticated` can still insert into `consents` directly (`initial_schema.sql:287`), although the app records consents only through `complete_onboarding`.

## 5. Improvement suggestions (not defects)

| Rank | Suggestion | Value | Effort |
|---|---|---|---|
| 1 | Run the manual checklists of iterations 2-8 on a real phone with the hosted backend | High | M |
| 2 | Add CI running tsc, lint and Jest on a clean cache (would have caught F-01) | High | S |
| 3 | Run the Maestro flows once on a USB-connected phone | Medium | M |
| 4 | A small test that checks each `api.ts` calls the expected RPC with the expected arguments | Medium | M |
| 5 | Include the user id in all per-user query keys | Medium | S |

## 6. What was not verified and why

- **Phases 4-10** (security, architecture and later phases): not requested. F-02 (fixed) was noticed along the way; Phase 4 should still check the session handling as a whole.
- **Anything on a device or emulator:** layouts, keyboard, dialer, WhatsApp, SMS, clipboard, real push delivery, session persistence.
- **Maestro flows:** read, not run.
- **EAS build:** not run, so the file variable and the `eas.json` environments are untested.
- **Live database:** SQL migrations were read, not executed. No data was touched. Whether the hosted project has all migrations applied is unknown.
- **Edge Function and database webhook:** read only for the payload contract and table access; not run (Phase 9).
- **Library API usage against official docs** for the installed versions: not checked systematically; type check, lint and `expo-doctor` pass.
- **Git history for secrets:** Phase 4.
