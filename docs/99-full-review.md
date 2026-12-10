# 99. Full review after iterations 1 to 8

Status: **instruction for the AI tool** (Claude Code). Run once after iterations 1 to 8 (and 7.1) are implemented, and again before any release.
Start with: `/full-review` (or paste: "Read `docs/specs/99-full-review.md` and execute it").

## 0. Ground rules

1. **Phases 1 to 9 are read-only.** Do not change code, config, specs or the backend while reviewing. Only write the report files named below.
2. **Do not assume.** If a spec is ambiguous or the code seems to contradict it, record it as a question in the report. Do not decide for the user.
3. **Evidence for every finding:** file path and line, the spec section or rule it violates, and a short explanation. No finding without evidence. Say "not verified" when you could not check something (for example it needs a device).
4. **Do not change the backend.** `supabase/` is maintained separately. If the app and the backend disagree, report it as a backend finding with the exact needed change.
5. Read the **installed** library versions (`package.json`, lock file) and check API usage against the official docs for those versions (Expo SDK 58, Expo Router, expo-notifications, NativeWind, TanStack Query, Supabase JS). Do not rely on memory for APIs that change between versions.
6. Do not run anything that touches real user data. Use the dev project only. Never print secrets, tokens or phone numbers.
7. Work through the phases in order. At the end of each phase append its results to the report. Keep a task list.

## 1. Output

Create `docs/review/REPORT.md` (and `docs/review/` if missing) with:

1. **Summary**: counts per severity, the five most important problems, an overall verdict (ready for testers, ready after fixes, not ready).
2. **Findings table** (one row per finding): `ID | Severity | Area | Where (file:line) | Problem | Evidence or spec reference | Proposed fix | Effort (S/M/L)`.
   - Severity: **Blocker** (data leak, security hole, crash, data loss, spec core flow broken), **High** (wrong behaviour, missing required state, will hurt users soon), **Medium** (quality, maintainability, performance), **Low** (style, nits), **Question** (needs the user's decision).
3. **Spec conformance matrix**: per iteration, every acceptance criterion with `Pass | Fail | Partial | Not verified` and a one-line reason.
4. **Backend questions**: anything the app needs or assumes from the backend that is missing or different.
5. **Improvement suggestions** (not defects): ranked by value and effort.
6. **What was not verified** and why.

Also save the raw command output (type check, lint, tests, audit) to `docs/review/commands.txt`. Redact secrets.

## 2. Phase 1: Baseline

- Record: git branch and commit, Node version, `package.json` versions of Expo SDK, React Native, React, Expo Router, Supabase JS, TanStack Query, NativeWind, i18next, Jest.
- Run and capture: `npx tsc --noEmit`, `npx expo lint`, `npx jest --coverage`, `npx expo-doctor`, `npx expo install --check`, `npm audit --omit=dev`.
- Any failure is a finding (Blocker if type check, lint or tests fail).
- Report test counts and coverage per folder. List features with no tests.
- Check that `.maestro/` flows exist for iterations 1 to 7 as the specs require.

## 3. Phase 2: Spec conformance (per iteration)

For iterations 1, 2, 3, 4, 5, 6, 7, 7.1 and 8, open the spec and check **every** item:
- Scope: each route, screen, component, state (loading, empty, error, success) and data-layer function exists as described, with the file names and query keys the spec names.
- Each **acceptance criterion**: verify in code, and in tests where possible. Mark Pass, Fail, Partial or Not verified.
- Each **Out of scope** item: confirm it was **not** built (scope creep is a finding).
- Each **error code** in the error-mapping table: the code is handled, mapped to the right message key and behaviour.
- Each **i18n key** in the spec: exists in both `pl.json` and `en.json` with the exact Polish text from the spec (differences are Low unless meaning changes).
- Each **decision** in the spec's decisions table: reflected in code.
- Test requirements: the listed Jest tests and Maestro `testID`s exist.

Then check **cross-iteration consistency**: later iterations changed earlier behaviour (for example request details moved to `requests/[id]/index.tsx`, "contact details coming soon" replaced, `get_match_contacts` changed shape). Look for leftovers, dead code and duplicated logic from the older versions.

## 4. Phase 3: Backend contract

Compare how the app calls the backend with `supabase/migrations/*.sql`:
- Every `supabase.rpc(...)` and `.from(...)` call: the function or table exists, argument names and types match, the Zod schema matches the real JSON shape, error codes handled are the ones the SQL raises.
- Listed in the specs, the client must **not** write these tables directly: `matches`, `request_dismissals`, `push_tokens`, `notifications`, and the worker, company and request tables (all writes go through RPCs). Search for `.insert(`, `.update(`, `.upsert(`, `.delete(` and justify each hit.
- `types/database.ts` is generated and not hand-edited; it is current with the migrations (compare function names and signatures).
- RPC results are validated at runtime with Zod before use.
- Supabase calls exist **only** in `features/*/api.ts`.
- Report anything the app relies on that the backend does not guarantee (for example ordering, limits, nullable fields).

## 5. Phase 4: Security and privacy

- Secrets: no `service_role` or secret key anywhere in the app; only the publishable key; env read only in `lib/env.ts`; `.env*` and `google-services.json` handling and `.gitignore`; no secrets in git history of tracked files (check recent commits and tracked files).
- Logging: grep for `console.*` and error reporters. Nothing logs passwords, tokens, push tokens, full user objects, or **phone numbers**.
- Phone numbers appear only where specs allow (accepted invitation contact views), never in navigation params, query keys, persisted storage, analytics or push payloads.
- Session: storage, refresh, sign-out clears the TanStack Query cache and unregisters the push token; no user data leaks between accounts on the same device.
- Authorization in the UI: route guards for role and onboarding state (worker-only and employer-only routes, awaiting-verification, onboarding incomplete). Try the bypass cases by reading the guard (`resolveArea`) and its tests.
- Input handling: all forms validated with Zod, lengths limited, no unsafe URL building (`tel:`, `sms:`, `wa.me` links built only from validated E.164 numbers), deep link and notification payloads validated (UUIDs, role) before navigation.
- Consent and legal: the three consents are recorded through the RPC, placeholder legal text clearly marked.
- Dependencies: `npm audit` results, abandoned or unnecessary packages, anything not listed in a spec that was added without explanation.

## 6. Phase 5: Code quality and architecture

Check against `AGENTS.md` and general good practice:
- TypeScript: `strict` is on; count `any`, `as` casts, `@ts-ignore`, `@ts-expect-error`, non-null `!` assertions; justify or flag each.
- Structure: screens in `app/` are thin; logic in `features/*`; UI primitives in `components/ui`; no circular imports; no feature importing another feature's internals.
- Duplication: repeated formatters, status badges, error mapping, loading and error views. Propose shared helpers where three or more copies exist.
- Dead code: unused exports, files, i18n keys, dependencies (use `npx knip` or `ts-prune` if available without installing anything permanently; otherwise search manually).
- Naming, file size (flag files over about 300 lines), function complexity, magic numbers, hard-coded strings or colours in screens.
- Error handling: one shared mapping from backend error codes to messages; no swallowed errors; no `catch {}` without a comment; user always sees a message and a way to retry.
- Async correctness: race conditions (double taps, stale responses), missing `await`, state updates after unmount, mutation `onSuccess`/`onError` and rollback paths, optimistic updates that can desync.
- Date and time: all dates formatted in `Europe/Warsaw` or the device zone consistently; DST edge cases; the `starts_at` and expiry logic; no `new Date(string)` on ambiguous formats.
- Money: the rate is PLN per hour, formatted consistently, no floating-point arithmetic on money.

## 7. Phase 6: React, React Native and Expo practices

- Hooks: dependency arrays, effects that should be event handlers, effects without cleanup (listeners, timers, `AppState`, notification listeners), stale closures.
- TanStack Query: sensible query keys (as listed in the specs), `staleTime` and `gcTime`, invalidation after every mutation, `focusManager` wired to `AppState`, `onlineManager` if offline behaviour matters, no fetching in effects, no duplicate requests for the same data, cache cleared on sign-out.
- Lists: `FlatList` (not `ScrollView` + map) for lists, stable `keyExtractor`, `React.memo` or stable callbacks where rows re-render, no inline heavy objects in render, images sized.
- Navigation: Expo Router layout structure, protected routes, back behaviour, no screens reachable in the wrong state, deep links and notification taps handled when the app is cold-started and backgrounded.
- Forms: React Hook Form + Zod, keyboard handling (`KeyboardAvoidingView`, scroll into view), submit disabled while loading, no double submit.
- Platform: Android back button, safe areas, status bar, notification channel, `POST_NOTIFICATIONS` permission flow on Android 13+, behaviour on iOS does not crash.
- Config: `app.json` or `app.config.*` (package id `com.ashmedi.staffo`, scheme, plugins, `extra.eas.projectId`, permissions limited to what is needed), `eas.json` profiles, version fields, no leftover template files from `create-expo-app` (example screens, assets, unused components such as the original tabs template).
- Performance: heavy work on the JS thread, big JSON validation in render paths, unnecessary re-renders (React DevTools profile if possible, otherwise by reading), bundle size contributors (large libraries), startup path.

## 8. Phase 7: UX, accessibility and i18n

- Every screen handles **loading, empty, error and success** states; error states have a retry action.
- Touch targets at least 44x44 pt; accessibility labels and roles on icon buttons, switches and badges; colour contrast of the placeholder tokens (primary `#0F766E` on white, muted text `#6B778C` on white and on `#F3F6F8`); status is never colour-only; dynamic font size does not break layouts; works on a small phone (360 dp wide).
- i18n: no hard-coded user-visible strings; `pl.json` and `en.json` have **identical key sets** (script the comparison); plural and interpolation correct; dates, numbers and currency formatted through the locale; the language follows the device with Polish fallback; push texts are Polish (known limitation).
- Copy: tone is simple and informal as agreed; inconsistent terms for the same thing (invitation, request, shift) are flagged.
- Flow review from the user's side: register, onboarding, worker profile, employer company, awaiting verification, create request, find workers, invite, worker invitations, accept, contacts, notifications settings. Note friction, dead ends, confusing wording.

## 9. Phase 8: Tests

- Are the specs' required tests present and meaningful (assert behaviour, not implementation)? Flag tests that only render or only snapshot.
- Mocks: Supabase, `expo-notifications`, `Linking`, clipboard mocked at the right level; no network in tests; no flaky timers.
- Missing tests for high-risk logic: route guard `resolveArea`, error mapping, notification target mapping, schemas, mappers, mutation rollback, sign-out cleanup.
- Maestro flows: realistic, use `testID`s, do not depend on production data, README explains seeding.
- Suggest the five highest-value missing tests with a short sketch each.

## 10. Phase 9: Push notifications (iteration 8) deep check

- Token lifecycle: registered after permission, refreshed on token change, removed on sign-out, never logged, moved correctly when users share a phone.
- Permission flow: soft prompt once after onboarding, "Not now" remembered per user, settings switch consistent with the OS permission state, blocked state shows the hint.
- Notification handling: foreground banner plus query invalidation, background tap, cold-start tap handled once, malformed payloads ignored, wrong role ignored.
- `supabase/functions/push/index.ts` (read-only review): secret check, input validation, error handling, token cleanup, payload size and content (no phone numbers or addresses), idempotency (webhook retries), rate limits and batching (Expo allows 100 messages per request), receipt handling (known limitation), logging without sensitive data, use of environment variables. Compare with the Expo and Supabase docs for the current API.

## 11. Phase 10: Fix plan (stop here and ask)

After the report is written, **stop** and present the user:
1. The summary and the Blockers and Highs.
2. A proposed fix plan in ordered batches (Blockers first, then Highs, then quick Medium wins), each with the files touched, risk, and tests to add.
3. The list of **Questions** that need the user's decision.

Wait for the user to approve batches. Then, **one batch at a time**:
- make the changes, add or update tests, update the relevant spec status and `docs/specs/CHANGELOG.md`;
- run `npx tsc --noEmit`, `npx expo lint`, `npx jest`;
- report what changed and what remains; update the finding status in `REPORT.md` (`Open | Fixed | Won't fix | Deferred`).

Never fix anything outside the approved batch. Never touch `supabase/`.

## 12. Finish

End with: the final counts per severity and status, the updated spec conformance matrix, items deferred, and the commands to rerun the checks.
