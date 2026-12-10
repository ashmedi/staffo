# Staffo review report: phases 1 to 9

Date: 2026-12-10. Phases 1-3 were last run at commit `4263857` (third run). **Phases 4 to 6** (security and privacy, code quality and architecture, React and Expo practices) were run at commit `1a55e9a`. **Phases 7 to 9** (UX, accessibility and i18n; tests; push notifications) were run at commit `16a44e0`. Phase 10 (fix plan) has **not** been run. Only files in `docs/review/` were changed. Raw command output: `docs/review/commands.txt`.

The first run (commit `29b9323`) found F-01 to F-22 and Q-01 to Q-04; F-01 to F-07 and F-12 have since been fixed. Phases 4-6 added F-25 to F-40, Q-05 and Q-06; phases 7-9 added F-41 to F-50. Between `4263857` and `1a55e9a` the review decisions for Q-01, Q-02, Q-04 and F-12 and a keyboard fix were committed; type check, lint and Jest (478 tests) passed on that code. The baseline numbers and the conformance matrix below were not regenerated.

## 1. Summary

| Severity | Open | Fixed |
|---|---|---|
| Blocker | 0 | 1 |
| High | 0 | 2 |
| Medium | 4 | 7 |
| Low | 34 | 2 |
| Question | 0 | 4 (+2 won't fix) |

**Verdict: ready for testers after fixes.** The push registration loop (F-41) has been fixed. Fix next: the settings button and selected states that are hard to see (F-42, F-43), and the placeholder support address (F-08).

**Most important open problems**

1. ~~F-41 (High): endless push token registration.~~ Fixed and confirmed on a phone.
2. **F-43 (Medium):** the selected option (including the irreversible role choice) is marked mainly by lime on white, contrast 1.17:1.
3. **F-42 (Medium):** the settings gear has no 44 pt touch target, because its size classes do not exist.
4. **F-08 (Medium):** unverified employers are told to write to `support@example.com`.
5. **F-27 (Medium):** lists of up to 200 items render all at once.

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
| F-25 | Medium | Forms, data loss | `app/(app)/profile/edit.tsx:31`; `features/employer/components/CompanyForm.tsx:30` | The edit screens show the error view whenever `isError` is true, even though data is loaded. A failed refetch (for example on returning to the app while offline) unmounts the form and discards what the user typed. | Code reading; TanStack Query keeps `data` when a refetch fails. Same pattern as F-06. Not reproduced on a device. | Show the error view only when there is no data. | S | Fixed: the form stays when data is loaded (tested; not on a device) |
| F-26 | Medium | Session | `features/auth/api.ts:30`; `features/auth/hooks.ts:21-34`; `features/onboarding/components/SignOutButton.tsx:7-18`; `features/employer/components/AwaitingVerification.tsx:59-65` | `signOut()` uses the default `global` scope: if the server cannot be reached, the session stays and the user remains signed in. The onboarding and awaiting-verification screens show no message; the homes show "unknown error". The query cache is cleared anyway. | `@supabase/auth-js` `_signOut` in `node_modules`; Supabase `signOut` docs. AGENTS.md: every screen handles the error state. | Depends on Q-05. With `scope: 'local'` sign-out always succeeds on the device. | S | Fixed: `scope: 'local'`, so sign-out works offline (tested with a mock; not on a device) |
| F-27 | Medium | Performance | `features/matching/components/WorkersList.tsx:168`; `features/requests/components/RequestsSection.tsx:48`; `features/invitations/components/WorkerInvitations.tsx:76` | Lists are `map` inside a `ScrollView`: up to 200 requests, 100 invitations and 50 worker cards are all rendered at once, and rows are not memoised. | Review Phase 6: `FlatList` for lists. Not profiled. | Use `FlatList` with the rest of the screen as its header. | M | Open |
| F-28 | Low | Push, privacy | `features/auth/hooks.ts:25-28`; `features/push/unregister.ts:10-23` | The push token is removed only by "Sign out" on that phone while online. If the session ends another way (expired, revoked, signed out from another device) or removal fails, the phone keeps receiving that user's notifications (first name, position, date) until another account registers on it. | Code reading; `register_push_token` is the only thing that moves a token. | Client alone cannot fix an expired session. Option: delete the user's tokens server-side when sessions are revoked. | M | Fixed: a signed-out app deletes the device registration (`features/push/revoke.ts`; tests; confirmed on a phone by the user) |
| F-29 | Low | Security, config | `app.json:15-25` | `android.allowBackup` is not set, so it is `true`: app data, including the stored session, can be included in Android backups. | Generated manifest (`expo config --type introspect`); Expo config docs: "Defaults to the Android default, which is `true`". Session storage: `lib/supabase.ts:11`. | Set `"allowBackup": false`. | S | Open |
| F-30 | Low | Config, permissions | `app.json:15-25` | The Android manifest asks for `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE`, which the app does not use. | Generated manifest and local `android/app/src/main/AndroidManifest.xml`. Review Phase 6: permissions limited to what is needed. | Add them to `android.blockedPermissions`; check that the dev client still works. | S | Open |
| F-31 | Low | Backend, consent | `supabase/migrations/20261204161446_initial_schema.sql:287`, `:299` | Any signed-in user can insert rows into `consents` directly, with any kind, version and date, so the table is weak evidence of what was accepted. | The app records consents only through `complete_onboarding`. | Backend: `revoke insert on public.consents from authenticated`. | S | Open |
| F-32 | Low | Backend, input | `supabase/migrations/20261204161446_initial_schema.sql:14`; `20261206091553_profile_trigger.sql:5`; `20261209060000_profile_role_and_onboarding.sql:15` | `profiles.first_name` has no length limit on the server; the 50-character limit exists only in the app. The name is shown to other users and in push texts. | No check constraint in any migration. | Backend: add `check (char_length(first_name) <= 50)`. | S | Open |
| F-33 | Low | Error handling | `WorkerHome.tsx:65`; `EmployerHome.tsx:50`; `RequestsSection.tsx:38`; `WorkerInvitations.tsx:60`; `InvitationDetails.tsx:42`; `InvitationsSection.tsx:74` | A failed refresh replaces content that is already on screen with an error view. | Same pattern as F-06, fixed only for matching workers and request details. | Show the error view only without data; otherwise an inline message. | S | Open |
| F-34 | Low | Async | `features/matching/hooks.ts:90-109` | Dismissing two workers quickly: if the first fails, its rollback restores the old list, including the second worker who was dismissed successfully, until the next refetch. | Code reading: the snapshot is taken per call and there is no refetch after success. | Put back only the failed worker, or invalidate in `onSettled`. | S | Open |
| F-35 | Low | Money format | `i18n/locales/pl.json:247`, `:425` (and `en.json`) | The worker's minimum rate is interpolated unformatted ("od 35.5 zł/h" in Polish); request rates use the locale format. | Compare `pl.json:365` (`{{rate, number}}`). Review Phase 5: consistent money format. | Use `{{rate, number}}`. | S | Open |
| F-36 | Low | Navigation | `features/requests/components/RequestDetails.tsx:48`, `:64`, `:141`; `features/matching/components/WorkersList.tsx:74`; `features/push/components/SettingsScreen.tsx:109` | Back calls `router.back()` without checking there is somewhere to go; after opening a `staffo://` link directly it may do nothing. `InvitationDetails.tsx:33` handles this. | Code reading; not verified on a device. Notification taps push on top of home and are not affected. | Share the `canGoBack() ? back() : replace('/')` helper. | S | Open |
| F-37 | Low | Forms | `features/auth/components/LoginForm.tsx:35`, `:79`; `RegisterForm.tsx:90` | The keyboard's "Done" key submits even while a request is running; only the button is disabled. | Review Phase 6: no double submit. Other forms use a synchronous lock. | Return early while busy. | S | Open |
| F-38 | Low | Dependencies | `package.json` | `expo-symbols` and `expo-web-browser` are not imported anywhere (template leftovers). | Text search of the source and config. | Remove with `npm uninstall`, then run `expo-doctor` and rebuild. | S | Open |
| F-39 | Low | Maintainability | The `errors.ts` of auth, employer, invitations, matching, onboarding, push, requests and worker; `features/requests/components/RequestForm.tsx` (337 lines) | The session-error test and the error-to-object cast are repeated in each error mapper although `isSessionError` exists. One file exceeds 300 lines. | Review Phase 5: one shared mapping; flag large files. | Use `isSessionError` everywhere; split the form fields out. | S | Open |
| F-40 | Low | Offline | `lib/queryClient.ts` | `onlineManager` is not connected to the network state, so queries fail instead of pausing offline and do not refetch on reconnect. | TanStack Query React Native docs. | Optional: connect it with `expo-network` (new dependency, needs approval). | S | Open |
| Q-05 | Question | Session | `features/auth/api.ts:30` | Signing out on one phone signs the user out on **all** their devices (Supabase default). Is that wanted? | Supabase docs: "the default scope is 'global'". Spec 01 does not say. | For "this device only": `signOut({ scope: 'local' })`, which also fixes most of F-26. | S | Fixed: this phone only (user decision) |
| Q-06 | Question | Backend, privacy | `supabase/migrations/20261204161446_initial_schema.sql:162-167`, `:293`, `:301-313` | Database rules allow more than the app shows. A verified employer can read every visible, available worker (name, rate, bio, availability) without creating a request, and any signed-in user can read all verified companies including NIP and venue addresses. Phone numbers are **not** exposed. Is this intended? | RLS policies read; not tried against a database. The app reads this data only through functions. | If not: remove the broad `select` policies, since the functions do not need them. | M | Won't fix (user decision, 2026-12-10) |
| F-41 | High | Push | `features/push/hooks.ts:99`, `features/push/registration.ts:64` | The token listener starts a loop. It calls `register()`, which calls `getExpoPushTokenAsync` without a device token; the library then calls `getDevicePushTokenAsync`, whose native code emits the "new token" event again, which calls the listener again. Each round is a request to Expo and a `register_push_token` call. The same event during sign-out (`unregister.ts:15`) can re-register the token that is being removed. | `node_modules/expo-notifications` 58.1.11: `build/getExpoPushTokenAsync.js` (calls `getDevicePushTokenAsync` unless `devicePushToken` is passed); `PushTokenModule.kt` (`promise.resolve(token); onNewToken(token)`). Expo docs warn that fetching the device token in this listener "may lead to an infinite loop" (read through a summarising fetch). The test mock never emits the event. | Pass the listener's token to `getExpoPushTokenAsync({ projectId, devicePushToken })` and ignore an event whose token equals the last one handled. Add a test whose mock emits the event like the library does. | S | Fixed: the listener passes its token on and ignores repeats (tested; confirmed on a phone by the user) |
| F-42 | Medium | Accessibility, layout | `features/push/components/SettingsButton.tsx:17,19`, `components/ui/StatusView.tsx:26` | `h-11`, `w-11`, `h-16`, `w-16` and `text-2xl` are not in this project's scale, so they produce no style. The settings gear is only as big as a 16 pt glyph, and the circle on status screens has no fixed size. | `tailwind.config.js` replaces `spacing` (0, 1, 2, 3, 4, 6, 8) and `fontSize`. AGENTS.md: touch target at least 44x44 pt. Not checked on a device. | Use `min-h-touch min-w-touch` and `text-xl`; give the circle an existing or new token size. | S | Open |
| F-43 | Medium | Accessibility | `components/ui/SelectableCard.tsx:29`, `Chip.tsx:22`, `Checkbox.tsx:36`, `Switch.tsx:11`, `theme/tokens.js:4` | The primary lime has 1.17:1 contrast on white and 1.08:1 on the surface colour. A selected card differs from an unselected one only by a lime border and a very light grey fill; selected chips, checked boxes and the "on" switch track are similarly faint at their edges. | WCAG 1.4.11 asks 3:1 for the visual state of controls. Computed from the tokens. | Add a non-colour cue to selected states (dark border and a check mark). Changing the brand colour is not needed. | S | Open |
| F-44 | Low | Accessibility | `components/ui/SegmentedSwitch.tsx:31`, `features/employer/components/CompanySummary.tsx` | Muted text on the surface colour is 4.17:1, below 4.5:1 for small text (on white it is 4.52:1). Red text on surface is 4.45:1. | WCAG 1.4.3; computed from `theme/tokens.js`. | Darken `text-muted` slightly (in `theme/` only). | S | Open |
| F-45 | Low | Accessibility | `features/requests/components/RequestRow.tsx:23`, `features/invitations/components/InvitationRow.tsx:26`, `features/worker/components/AvailabilitySection.tsx:71` | The row labels replace the row's text for screen readers: a request is read without status, date, rate or headcount; an invitation without status, time, venue or expiry. Weekday chips are read as two-letter abbreviations. | Phase 7: accessibility labels. Not tested with TalkBack. | Include status and time in the labels; add full weekday names as chip labels. | S | Open |
| F-46 | Low | Push | `features/push/components/PushController.tsx:51,77` | For a wrong role or malformed data the app stays on the current screen instead of opening home. A closed app starts on home anyway, so only the running app differs. | Spec 08 §5.6 (`null` = open home) and acceptance criterion 6. | Navigate to home when the target is `null`. | S | Open |
| F-47 | Low | Backend, push | `supabase/functions/push/index.ts:33,37-38,61-70` | Database update and delete errors are ignored and the function still answers 200 (this is why rows stayed `pending` unnoticed when grants were missing). A malformed request body or an Expo answer without `data` throws. | Phase 9: error handling. | Backend change: check every `error`, log the code, answer 500; validate the body and the Expo response. | S | Open |
| F-48 | Low | Backend, push | `supabase/functions/push/index.ts:31-72` | Push receipts are never checked, so dead tokens and delivery errors reported only there go unnoticed; `sent` means only "accepted by Expo". No retry on 429 or 5xx. The row status is not checked before sending, so a repeated webhook call sends twice. | Expo docs: check receipts after about 15 minutes; back off and retry on 429 and 5xx. | Backend change, can wait: claim the row (`pending` only) before sending; add a scheduled receipt check and retry. | M | Open |
| F-49 | Low | Tests | `features/*/api.ts`, `features/push/registration.ts`, `features/push/storage.ts` | The `api.ts` modules are mocked everywhere and mostly never run (0-17% of lines), so a wrong RPC name or argument would pass all tests. `registration.ts` is at 24%. | Coverage run, `commands.txt`. | Contract tests with a mocked Supabase client (see Phase 8 list). | M | Open |
| F-50 | Low | Tests, Maestro | `.maestro/employer-request.yaml:13,53` | The flow taps tomorrow's day number in the date dialog. On the last day of a month, "1" is the first day of the shown month (in the past), so the flow fails. | Flow read, not run. | Move to the next month when the day is 1, or keep the default date. | S | Open |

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

## Phase 4: security and privacy

| Check | Result |
|---|---|
| Secrets in app code | Pass. Only the publishable key, read in `lib/env.ts`, which rejects `sb_secret_` |
| Secrets in git history (all local refs) | Pass. No match for secret or publishable keys, private keys, JWTs, Google API keys, push tokens or project URLs; no `.env` (except `.env.example`), service-account or `google-services.json` file |
| Ignored files | Pass. `.env*`, `google-services.json`, `firebase-service-account.json` (present in the project root, never committed), `supabase/.temp/`. The old `review-fixes` branch is gone from GitHub |
| Logging | Pass. Six `console.warn` calls, all with codes or key names only |
| Phone numbers | Pass. Not in route params, query keys, storage, logs or push payloads; shown only in accepted-invitation contact views. `private_contacts` cannot be written directly |
| Session and cache | Cache is cleared when the account ends or changes. Gaps: F-29 |
| Route guards | Pass. `resolveArea` plus `Stack.Protected`; role screens guarded in `app/(app)/_layout.tsx`. Unknown roles fall through to the app area, where role screens stay closed |
| Input handling | Pass. Route params and notification data validated; `tel:`, `sms:`, `wa.me` built only from valid E.164 numbers |
| Consent and legal | Pass in the app (one RPC, draft badge on legal text). Backend gap: F-31 |
| Database access rules | Contact functions check membership and match status. F-31, F-32, Q-06 |
| Dependencies | `npm audit`: see F-20. Unused: F-38 |

## Phase 5: code quality and architecture

| Check | Result |
|---|---|
| TypeScript | `strict` on. No `any`, `@ts-ignore`, `@ts-expect-error` or non-null assertions found by search. 2 `eslint-disable` lines, both explained by context. About 30 `as` casts: mostly the error-object cast (F-39), `id as string` behind an `enabled` guard, and 2 commented RPC parameter casts |
| Structure | Screens in `app/` are thin except the worker profile edit screen. Features import each other's components and hooks (requests and matching, employer and requests, auth and push); see F-16. No problematic import cycle seen in reading, **not checked with a tool** |
| Duplication | F-16, F-39 |
| Dead code | F-17, F-38. Unused exports **not checked with a tool** |
| Size, colours, strings | One file over 300 lines (F-39). No hex colours in `app`, `components` or `features` |
| Error handling | Every empty catch is intentional (push is best effort). Gaps: F-25, F-26, F-33 |
| Async | Synchronous locks against double taps; optimistic updates roll back. Gaps: F-34, F-37 |
| Dates | Entry and display use the device time zone; matching and push texts use Europe/Warsaw. Same result for users in Poland |
| Money | No arithmetic on money. Formatting gap: F-35 |

## Phase 6: React, React Native and Expo practices

| Check | Result |
|---|---|
| Hooks and effects | Pass. Listeners and timers are cleaned up; the token-refresh listener is app-lifetime on purpose |
| TanStack Query | Keys, invalidation, `focusManager` and clearing on sign-out are in place. Gaps: F-34, F-40 |
| Lists | F-27 |
| Navigation | Protected routes used as the Expo Router docs describe. Gap: F-36 |
| Notification taps | `getLastNotificationResponse` / `clearLastNotificationResponse` are the current APIs in the installed version (the `Async` forms are deprecated). Channel is created before the permission prompt, as the docs require |
| Forms and keyboard | React Hook Form with Zod. Keyboard fix confirmed on a phone by the user. Gap: F-37 |
| Platform | iOS and Expo Go are guarded for push. Android back and safe areas not verified on a device |
| Config | Package id, scheme, plugins, `projectId` and EAS profiles in order. No template screens left. Gaps: F-29, F-30, F-38 |
| Performance | No heavy work in render paths seen; validation happens in query functions. F-27. Not profiled |

## Phase 7: UX, accessibility and i18n

The review brief names `#0F766E` as the primary colour; the project uses `#D0FE1D` (AGENTS.md, `theme/tokens.js`). The actual tokens were measured.

| Check | Result |
|---|---|
| Loading, empty, error, success states | Mostly pass. Open: failed refresh replaces content (F-33), silent messages (F-09, F-10) |
| Touch targets 44x44 | Pass except the settings gear (F-42) |
| Roles and labels (buttons, switch, checkboxes, tabs, chips, toast) | Pass; row labels incomplete (F-45) |
| Contrast: text on white / surface | 16.27 / 14.99 pass |
| Contrast: muted text on white / surface | 4.52 pass / 4.17 fail (F-44) |
| Contrast: dark text on lime | 13.85 pass |
| Contrast: lime against white / surface (control state) | 1.17 / 1.08 fail (F-43) |
| Status never shown by colour alone | Pass for badges and the availability dot (text beside it) |
| Dynamic font size | Nothing disables scaling. Large sizes not tried; the notification prompt and profile error screens do not scroll |
| 360 dp wide phone | Not verified (needs a device) |
| Hard-coded strings | None found by search |
| pl and en keys | Identical: 358 each, same placeholders |
| Plurals and interpolation | Pass: counts are worded to avoid plural forms |
| Locale formatting | Dates follow the app language; worker rates do not (F-35) |
| Device language with Polish fallback | Pass (`i18n/index.ts`) |
| Push texts in Polish | Pass (Polish only, as spec 08 decides) |
| Copy and terms | Consistent ("zapytanie", "zaproszenie"); no change suggested |

**Flow** (register, onboarding, setup, home, request, invite, accept, contact, settings), from code: no dead end found. Weak spots are the faint selection on the role screen, which cannot be changed later (F-43), and the small settings gear (F-42).

## Phase 8: tests

57 suites, 490 tests, all pass. Coverage: statements 83.6%, branches 78.7%, functions 75.9%, lines 85.6%. No snapshot, skipped or focused tests. No network: `lib/supabase` is stubbed globally. One use of fake timers. The "worker failed to exit gracefully" warning remains (F-21).

High-risk logic **with** tests: `resolveArea`, error mapping, notification target mapping, sign-out and token cleanup, dismiss rollback. **Gaps:** F-49, and nothing exercises the real behaviour of the token listener (F-41).

Maestro: flows use real `testID`s, create only `maestro+` users, and the README explains seeding and warns against production. Open: F-11, F-13, F-14, F-50. Flows were not run.

**Five most valuable missing tests**

1. **Token listener ends.** Mock `getExpoPushTokenAsync` so that a call without `devicePushToken` fires the registered listener. Render `usePushRegistration`, flush, expect at most two `registerPushToken` calls.
2. **API contract.** Mock `supabase.rpc` and `from`. For each function in `features/*/api.ts`, expect the RPC name and argument keys used in the migrations, and that `error` is thrown.
3. **Permission and token.** Real `registration.ts`: the channel is created before the permission request; a missing project id throws; each system status maps correctly.
4. **Class names exist.** Scan `className` strings for `h-`, `w-`, `p-`, `m-`, `text-<size>` and fail on a value not in `theme/tokens.js` (catches F-42).
5. **Tap with wrong role.** Emit a response with an employer kind while the role is worker; expect navigation to home and the response cleared (after F-46).

## Phase 9: push notifications

| Check | Result |
|---|---|
| Register at start and when permission is granted later | Pass |
| New token registered | **Fail:** loops (F-41) |
| Token removed at sign-out; signed-out phone stops receiving | Pass (F-28, confirmed on a phone); race in F-41 |
| Token moves to the latest user on a shared phone; at most 5 per user | Pass (SQL read) |
| Permission flow: soft prompt, channel first, blocked state links to settings | Pass |
| Foreground banner and data refresh | Pass |
| Tap in background and from closed app, handled once | Pass |
| Malformed data or wrong role | Ignored safely, but home is not opened (F-46) |
| Function: webhook secret | Pass: rejects a missing or wrong header, also when the secret is unset |
| Function: payload content and size | Pass: ids only, plus first name and position in the text; no contact data |
| Function: batching | Pass: at most 5 messages per call (Expo limit 100) |
| Function: dead tokens | Partly: from tickets only (F-48) |
| Function: errors, idempotency, retries, receipts | Fail (F-47, F-48) |
| Function: logging | Nothing is logged: no leak, but nothing to debug with (F-47) |
| Function: environment variables | Works. Supabase docs now list `SUPABASE_SERVICE_ROLE_KEY` under "Legacy keys" and offer `SUPABASE_SECRET_KEYS` |

**How to confirm F-41 on the hosted project:** keep the app open and signed in on a phone with notifications allowed, then run this twice, some seconds apart, in the SQL editor: `select last_seen_at, now() from public.push_tokens order by last_seen_at desc limit 3;`. If `last_seen_at` keeps moving without touching the phone, the loop is real.

## 5. Improvement suggestions (not defects)

| Rank | Suggestion | Value | Effort |
|---|---|---|---|
| 1 | Run the manual checklists of iterations 2-8 on a real phone with the hosted backend | High | M |
| 2 | Add CI running tsc, lint and Jest on a clean cache (would have caught F-01) | High | S |
| 3 | Run the Maestro flows once on a USB-connected phone | Medium | M |
| 4 | A small test that checks each `api.ts` calls the expected RPC with the expected arguments | Medium | M |
| 5 | Include the user id in all per-user query keys | Medium | S |
| 6 | Restrict the Firebase API key in Google Cloud to the app's package and signing certificate (the file was briefly on a public branch) | Medium | S |
| 7 | Move `firebase-service-account.json` out of the project folder once it is uploaded to Expo | Medium | S |
| 8 | Backend: move the push function from the legacy service role key to a secret key | Low | S |

## 6. What was not verified and why

- **Phase 10** (fix plan): not requested.
- **F-41 at run time, TalkBack, large font sizes, 360 dp layout:** need a device.
- **Unused exports and import cycles:** running `knip` and `madge` through `npx` was blocked by the tool permission check, so these were searched by hand and not exhaustively.
- **Performance:** not profiled.
- **Anything on a device or emulator:** layouts, keyboard, dialer, WhatsApp, SMS, clipboard, real push delivery, session persistence.
- **Maestro flows:** read, not run.
- **EAS build:** not run, so the file variable and the `eas.json` environments are untested.
- **Live database:** SQL migrations were read, not executed. No data was touched. Whether the hosted project has all migrations applied is unknown.
- **Edge Function and database webhook:** reviewed by reading; not run by this review. Supabase docs do not say whether webhooks retry.
- **Library API usage against official docs:** checked for app config permissions and backup, notifications, protected routes, TanStack Query on React Native and Supabase sign-out. NativeWind and the rest were not checked.
- **GitHub:** whether the commit from the deleted branch is still reachable by its hash was not checked.
