# Changelog

## Unreleased

### Iteration 12: scheduled jobs, reminders, fresh availability (implemented 2026-12-15, manual test pending)
- Language: the app tells the server the language (`set_language`) after sign-in and whenever it changes (it follows the phone language; no switcher was added).
- Notification taps: `shift_reminder_24h`, `shift_reminder_2h`, `invitation_expiring` open the invitation; `shift_missing_workers` opens the request; `availability_stale` opens the Start tab with the availability card highlighted and scrolled into view.
- One-tap availability: the confirm button needs no dialog and shows "Dziękujemy, dostępność potwierdzona".
- Errors: `not_pending` and `invitation_expired` show the same message ("To zaproszenie wygasło lub nie jest już aktualne"); the two older texts were removed.
- Backend (maintained separately, applied): migrations `20261216090000` and `20261216100000` (needs `pg_cron`), plus `20261216110000_push_language_grant.sql` (lets `push` read `profiles.language`); `push` deployed with Polish and English texts for all twelve kinds; `types/database.ts` regenerated.
- Deferred: the manual tests of spec section 3.

### Visual consistency: screen headers (2026-12-14, not checked on a device)
- One rule for every screen: a screen opened from another one shows "Wróć" at the top left (pinned); any other screen shows the logo in the same place. Never both. It is built into `Screen` (`back`, `headerRight`, `logo`).
- "Wróć" buttons at the bottom of forms, settings, legal texts, account deletion and setup steps moved to the top. The logo is now also on every tab and on setup, gate and error screens.
- Zapytania has a title ("Moje zapytania"); the Zaproszenia title has the same size as the other tabs.
- Unchanged: the report/block menu and the cancel dialog keep their buttons at the bottom; the password reset keeps its "cancel" button.

### Iteration 11: my shifts, cancelling, bottom tabs (implemented and tested 2026-12-14)
- **Bottom tabs:** worker Start, Zmiany, Zaproszenia (badge), Profil; employer Start, Zapytania, Firma. The single home screens are gone.
- **Worker:** upcoming and past shifts, next shift on Start, add to calendar, open in maps, cancel an accepted shift.
- **Employer:** "Najbliższe zmiany" (7 days, no phones), remove an accepted worker, "Brakuje: n".
- **Settings:** the notifications switch moved to Profil / Firma, with Help and Sign out; the gear is removed.
- New libraries: `@expo/vector-icons`, `expo-calendar`. **A new development build is required.**
- Backend (maintained separately): migrations `20261214080000` and `20261214090000` (applied), `types/database.ts` regenerated. The `push` function handles `shift_removed` and names the cancellation reason.
- Tested by the product owner.

### Bigger settings button (2026-12-13, review F-42)
- The gear on both home screens was tiny: its size classes do not exist in the theme. It is now a 44 pt round button with a 28 pt glyph. The status-screen circle from the same finding is unchanged.

### App icons (2026-12-12, check on a phone pending)
- The Expo placeholder app icon, Android adaptive and themed icons, splash image and web favicon are replaced by the two-people mark cut out of `assets/images/logo.png`.
- New `assets/images/notification-icon.png`, set in the `expo-notifications` plugin.
- A new native build is required.

### Iteration 10: account and trust basics (implemented 2026-12-12, manual check pending)
- **Email confirmation (code):** new `(auth)/verify-email` (resend after 60 s, change email, sign in); an unconfirmed login sends a new code and opens it. Replaces the "we sent you a link" message.
- **Password reset (code):** "Forgot password?" on login, `forgot-password` and `reset-password`; a stored recovery flag keeps the app closed until the new password is saved (`resolveArea`: `recovery`).
- **Legal:** texts in `content/legal`, `LEGAL_VERSION` in `lib/legal.ts`, public `legal/[doc]` linked from login, registration, consents and settings; re-acceptance gate (`resolveArea`: `legal-update`).
- **Settings:** account (email, blocked, delete), information (terms, privacy, help), sign out, version. New help screen with a prefilled email.
- **Delete account:** password check, `delete-account` function, goodbye screen; offered in settings, onboarding, setup and awaiting verification.
- **Report and block:** "⋯" on worker cards, invitation rows and the worker's invitation details; "Blocked" list with unblock.
- Push: `shift_cancelled` opens the request.
- Backend (maintained separately): migration `20261212140000_account_trust.sql` (applied), functions `delete-account` and `push`, email templates; `types/database.ts` regenerated.
- Added beyond the spec: `Button` variant `danger`; a "sign in" button on the code screen. Decisions and differences: spec section 4.10.
- Deferred: the manual checklist, running the Maestro flows.

### Specs synced with the code (2026-12-11)
- Documentation only, no behaviour change. Specs 00-09 updated where the code differs on purpose: `supabase/` paths and migration names, the backend contract in the overview, the separate "read" buttons on the consents step, superseded "coming soon" and auto-fill text, which iteration 6 functions require a verified company, push setup and module layout, photo processing details.
- Places where the code does not meet a spec are marked "As built" and stay open: review F-09, F-10, F-46.
- New reports: `docs/reports/mvp-business-report.md` and `docs/reports/mvp-technical-report.md`.

### Iteration 9: worker profile photo (implemented 2026-12-10, manual check pending)
- Worker home: a large avatar (photo or initial) with an edit badge opens the new screen `(app)/photo`: choose from the gallery, take a photo, remove (with confirmation). The picture is cropped square, scaled to at most 512 px and saved as JPEG (quality 0.8, then 0.6; over 1 MB shows a message).
- Employers see the photo on worker cards and on invitation rows (including accepted ones); without a photo, or when it fails to load, the initial is shown. Pull-to-refresh reloads photos.
- New `features/avatars` (api, hooks, processing, errors, schemas, screen) and `components/ui/Avatar`. One `get_worker_avatars` and one `createSignedUrls` call per list; query key `['avatars', ids]`, stale after 45 minutes. Photo paths and URLs are never logged.
- Beyond the spec: a picture the picker did not crop square is cropped to its centre; i18n keys `photo.change`, `photo.cancel`, `photo.openSettings`; the microphone permission is blocked in the image picker plugin.
- New dependencies: `expo-image` ~58.0.19, `expo-image-manipulator` ~58.0.16, `expo-image-picker` ~58.0.10. A new development build is required.
- Backend: migration `20261210210000_worker_avatars.sql` (already applied on the hosted project); `types/database.ts` regenerated.
- Fixed during the first phone test: the resized picture was read with `fetch`, which returned 404 on the phone, so the text "File not found" was uploaded as the photo. The bytes now come from the image manipulator, and anything that is not a JPEG is refused. Failed photo steps are logged in development (without paths or URLs).
- Deferred: the manual checklist (spec section 9, including the Storage access checks), running the Maestro flow. Out of scope as listed in spec section 5 (among others: cleanup of orphaned files, deleting photos with the account).

### Review fix F-41 (2026-12-10)
- Push: while signed in, the app registered its push token over and over without stopping, because reading the token fired the "token changed" event. It now registers once at start and again only when the token really changes. Confirmed on a phone.

### Review fix F-28 (2026-12-10)
- Push: a signed-out phone deletes its Firebase registration, so it stops receiving the previous account's notifications after an expired or revoked session, or after signing out offline (once the app is opened online). Confirmed on a phone.

### Review fixes F-25 and F-26 (2026-12-10)
- Editing the worker profile or the company: a failed background refresh (for example offline) keeps the form and what was typed, instead of replacing it with an error.
- "Sign out" now ends the session on this phone only (before: on all devices) and works offline. Offline, this phone's push token cannot be removed and stays registered (review F-28).

### Keyboard fix (2026-12-10)
- Android: the keyboard no longer covers the lower fields of forms (reported on the registration screen); `Screen` uses `KeyboardAvoidingView` with `padding` on both platforms. Confirmed on a phone.

### Review decisions (2026-12-10)
- Request details: when loading fails (for example offline) the screen shows the error with "Try again" instead of "Request not found". A failed refresh keeps the request on screen.
- Notification settings: the switch is on only when notifications are enabled for the account and the phone permission is granted.
- Backend: new migration `20261210010000_company_manager_access.sql` lets company managers view and edit the company (before: owner only). Applied.
- Push: permission granted in the phone settings now takes effect when the user returns to the app, not only after a restart.

### Push delivery fix (2026-12-10)
- Backend: new migration `20261210000000_push_service_role_grants.sql` gives the `push` Edge Function access to `notifications` and `push_tokens`. Without it notifications stayed `pending` on a hosted project.
- Removed a duplicate of the function under `supabase/migrations/functions/`.

### Review fixes (2026-12-10)
- Push: a notification tapped while signed out is discarded; before, its screen opened after the next sign-in.
- Session: any query failing with `not_authenticated`, 401 or an expired token signs the user out (before, only writes did).
- Matching workers: invite or dismiss on a request that no longer exists returns to the requests list; a failed refresh shows a message and keeps the loaded list.
- Session: the query cache is now cleared whenever the signed-in account ends or changes (revoked or expired session, another account), not only on "Sign out". Before, the next account on the same phone could be shown the previous account's cached data.
- Tests: Jest timeout raised to 60 s, so the first wizard tests no longer time out on a cold cache.
- Build: `google-services.json` is no longer expected in the repository. New `app.config.js` reads its path from the EAS file variable `GOOGLE_SERVICES_JSON`, falling back to the local file; each profile in `eas.json` names its environment.

### Iteration 8: push notifications (implemented 2026-12-09, manual check pending)
- Android only (iOS and emulators are skipped without error). New `features/push`: `api` (RPCs `register_push_token`, `unregister_push_token`, `set_push_enabled`, select of `profiles.push_enabled`), `registration` (the only module touching `expo-notifications`: channel `default`, permission, token with the EAS `projectId`, foreground banner), `navigation` (`notificationTarget`, query invalidation), `hooks`, `unregister`, `PushController`.
- Permission prompt: a full screen shown once after onboarding (worker: profile saved; employer: company registered, also while awaiting verification) and once at the next start for existing users. "Nie teraz" is remembered per user in local storage. Implemented as a root-level gate: area `notifications` with route group `app/(notifications)/prompt`, shown before the normal area.
- Token registered at every start when permission is already granted and the switch is on (never prompts at start-up); re-registered when the device token changes; errors are logged by code only. Sign-out removes this device's token first (best effort, 3 s timeout).
- Settings screen `(app)/settings` (gear next to the logo on both homes): "Powiadomienia" switch with rollback on error, system permission request, and the blocked hint with "Otwórz ustawienia".
- Foreground push shows a banner and invalidates invitation and request queries; a tap opens `/invitations/<match_id>` (worker) or `/requests/<request_id>` (employer) for a running or closed app; wrong role or malformed ids open home.
- Types regenerated (`push_enabled`, the three RPCs). `tsconfig.json` and `eslint.config.js` now exclude `backend/` (the Deno Edge Function is not app code). `jest.setup.ts` mocks `expo-notifications` and `expo-device` globally.
- Tests: target mapping, query invalidation, registration rules, prompt, settings, sign-out order, controller, unregister timeout (455 tests in total).
- Deferred: the manual checklist on an Android development build with hosted Supabase (spec section 10); the Expo token temporary log from stage 1 was not added (use the Expo tool with a token from a debug session if needed).

### Iteration 7.1: contact channels (implemented 2026-12-09, manual check pending)
- Every contact card (worker's accepted view, employer's accepted rows) offers Call (`tel:`), WhatsApp (`https://wa.me/<digits>`), SMS (`sms:`) and Copy, two per row. A malformed number hides Call, WhatsApp and SMS and keeps Copy. A failure to open shows `invitations.contact.openFailed`; a failed copy shows `copyFailed`.
- New shared `ContactActions` and pure helpers `telUrl`, `smsUrl`, `whatsappUrl` (valid E.164 only, built at press time, numbers never logged). No pre-filled text, no installed-app detection, no chat.
- Tests: helpers, `ContactActions`, `ContactCard`, worker and employer views. Maestro: `worker-respond.yaml` and `employer-sees-contact.yaml` check that the WhatsApp and SMS buttons are visible.
- Deferred: the manual checklist on a physical phone.

### Iteration 7: worker invitations and contacts (implemented 2026-12-09, manual check pending)
- Worker home: "Zaproszenia" section with a count of pending (not expired) invitations and an "Oczekujące | Historia" switch (pending by soonest expiry, history newest first). Rows show company, position, time, venue, and expiry (pending) or status (history). Refetches on focus, pull-to-refresh and when the app returns to the foreground. Loading, error and empty states.
- Invitation details (`invitations/[id]`, worker only): company, position, cooperation, time (no end for permanent work), rate, venue with address, expiry. No phone before acceptance. "Akceptuję" asks for confirmation ("Pracodawca zobaczy Twój numer telefonu."), "Odrzucam" has no dialog; both are final. After accepting: the accepted view with the employer's contact people (name, phone), "Zadzwoń" (dialer) and "Kopiuj" (clipboard). Declined, withdrawn, expired and cancelled show a banner and no actions or contact. Not found for a missing or foreign invitation.
- Employer request details: accepted rows show the worker's first name and phone with "Zadzwoń" and "Kopiuj" (replaces the "coming soon" caption); "Zaakceptowało: n z N" under the heading; contacts refetch together with the invitations. A cancelled request shows no contact.
- Worker-only protection of `invitations/[id]` in `(app)/_layout.tsx`.
- Data layer `features/invitations` (schemas, mappers, errors, api, hooks) and `listRequestContacts` / `useRequestContacts` in `features/matching`. Query keys `['invitations']`, `['invitation', id]`, `['matchContacts', id]`, `['request', id, 'contacts']`. The client never writes `matches`; answers go through `respond_match`. Phone numbers are not logged or persisted (the cache is cleared on sign-out).
- TanStack Query's `focusManager` is wired to `AppState` in `lib/queryClient.ts`.
- New dependency: `expo-clipboard` ~58.0.4 (installed with `npx expo install`).
- `types/database.ts` regenerated after the migration.
- Tests: mappers, schemas, error mapping, hooks, contact card, worker list, details (worker and employer), routing, focus wiring. Maestro: `worker-respond.yaml`, `employer-sees-contact.yaml`.
- Deferred: manual checklist in Expo Go and the Maestro runs.
- Change (2026-12-09): accepting an invitation no longer fills the request. A match is consent to contact, not a hire; the employer may talk to more people than the headcount and closes the request manually. New migration `backend/20261209120000_respond_match_no_autofill.sql` removes the auto-fill and the `request_full` error from `respond_match`; the app drops the `request_full` mapping and message. Spec 07 (contract, decisions, criterion 6, checklist) updated.

### Iteration 6: find workers and invitations (implemented 2026-12-09, manual check pending)
- Request details: "Find workers" is enabled for open requests (disabled otherwise, "coming soon" removed) and opens the new matching workers screen. New "Invitations" section (all statuses): first name, status badge (Oczekuje / Zaakceptowano / Odrzucono / Wycofano / Wygasło), expiry of pending ones, "Wycofaj" with confirmation only for pending invitations sent by the company, a "contact details coming soon" caption for accepted ones. Refetches on pull-to-refresh and when the screen regains focus.
- Matching workers screen (`requests/[id]/workers`): request summary, worker cards (first name, experience range, availability with colour dot and detail, minimum rate or "Stawka do ustalenia", description clamped to three lines with "Więcej", last confirmation date; no phone, distance or percentage), "Zaproś" (card leaves, confirmation message) and "Odrzuć" (optimistic, rolls back with a message on failure). Loading, error, empty, "no longer open" and the 50-results note. Pull-to-refresh.
- Routing: details moved to `requests/[id]/index.tsx`; `requests/[id]/workers.tsx` added; both employer-only in `(app)/_layout.tsx`.
- Data layer `features/matching` (schemas, mappers, format, errors, api, hooks); query keys `['request', id, 'workers']` and `['request', id, 'invitations']`. All writes go through the RPCs; the client never writes `matches` or `request_dismissals`.
- UI primitives: `ExpandableText`, `Toast`.
- `types/database.ts` regenerated after the migration.
- Tests: mappers, schemas, error mapping, hooks (cache updates and rollback), card, workers screen, invitations on the details, routing for worker and employer. Maestro: `employer-invite.yaml` (seeding notes in `.maestro/README.md`).
- Deferred: manual checklist in Expo Go and the Maestro run.

### Iteration 5: employer requests (implemented 2026-12-09, manual check pending)
- Employer home: "New request" button and "My requests" with an Active / Archive switch (Active: open, soonest first; Archive: filled, cancelled and expired, newest first), empty states, pull-to-refresh. The "coming soon" note is removed.
- New request form: venue line (first venue), position, cooperation type (single shift, casual, permanent), date and time inputs per type (a single shift whose end is not later than the start ends the next day, with a hint; permanent has no end), hourly rate, headcount stepper 1-20, minimum experience. Client validation mirrors the backend (start in the future and within 90 days, end required and after the start, rate above 0). On success the screen is replaced by the request details. "Create similar" prefills everything except dates (`?from=<id>`).
- Request details: status badge, all data, "Mark as filled" and "Cancel request" with confirmation (only for open requests; `not_open` refetches and shows a message), "Create similar", a disabled "Find workers" button with "Coming soon".
- Employer-only routes (`requests/new`, `requests/[id]`, `company/edit`) and the worker-only `profile/edit` are protected in `(app)/_layout.tsx`: other roles are redirected to home.
- Data layer `features/requests` (schemas, mappers, format, errors, api, hooks). All writes go through the RPC functions; the client never writes `requests`.
- UI primitives: `TimeField`, `Stepper`, `SegmentedSwitch`; `Badge` got more tones (used by the request `StatusBadge`). The rate parser moved to `lib/rate.ts` (shared with the worker feature).
- `types/database.ts` regenerated after the migration.
- Tests: mappers (all cooperation types, next-day rule, grouping), Zod schema, error mapping, form, details, home list, routing for worker and employer (239 tests in total). Maestro: `employer-request.yaml` (needs a verified employer; see `.maestro/README.md`).
- Deferred: manual checklist in Expo Go and the Maestro run.

### Iteration 4: employer company, venue and verification (implemented 2026-12-09, manual check pending)
- Router: new states "company setup" and "awaiting verification" (`resolveArea` extended; the company is loaded only for employers). Unverified employers can only reach the awaiting screen and its edit screen; workers never reach the company wizard.
- Three-step company wizard (company and NIP, first venue, contact phone) with one form in the layout; nothing is saved until "Finish", which calls `register_company`. NIP is normalised and its checksum validated on the client. Server errors go on the field and take the user to its step.
- Awaiting screen: status text, data summary (no phone), "Check status", "Edit company details", "Sign out", pull-to-refresh, refetch when the app returns to the foreground. Support line uses the placeholder `SUPPORT_EMAIL` in `lib/config.ts` (to be replaced).
- Shared edit form for the awaiting and verified states (`update_my_company`); name and NIP are disabled once the company is verified.
- Employer home: company card with the "Verified company" badge, edit button, "coming soon" note.
- Phone helpers moved to `lib/phone.ts` (shared by worker and employer); the city selection is now a shared `CityPicker`.
- UI primitives: `Badge`, `StatusView`; `Screen` supports pull-to-refresh; `TextField` shows a disabled look.
- `types/database.ts` regenerated after the migration.
- Tests: mappers, Zod schema, error mapping, `resolveArea` (employer cases), wizard, edit form (locked and unlocked), routing for employer and worker (162 tests in total). Maestro: `employer-setup.yaml` added; `onboarding.yaml` now ends in the company setup.
- Deferred: manual checklist in Expo Go (including verifying the company in Studio, spec appendix A) and the Maestro run.

### Iteration 3: worker profile and availability (implemented 2026-12-09, manual check pending)
- Router: new state "worker setup" (`resolveArea` extended; the worker profile is loaded only for the `worker` role). Workers without a profile are sent to `(worker-setup)`; employers never are.
- Four-step wizard (positions and experience, area, availability, contact) with one React Hook Form instance in the layout; nothing is saved until "Finish", which calls `save_worker_profile`. Server errors are put on the field and the user is taken to its step.
- Worker home: profile summary card (no phone number), visibility switch (optimistic, rolls back on error; the only direct write), "Confirm availability", edit button. Edit screen at `profile/edit`, prefilled from `get_my_worker_profile`.
- Data layer: `features/worker` (schemas, mappers, errors, api, hooks), `features/catalog` (cities, positions).
- UI primitives: `Chip`, `Switch`, `DateField`; `TextField` got a character counter and a multiline height. Theme tokens `info` and `warning` added for the availability colour dots.
- Libraries added: `@react-native-community/datetimepicker` 9.2.1 (SDK 58 version, config plugin added to `app.json`) and `libphonenumber-js`.
- `types/database.ts` regenerated after the migration.
- Tests: mappers, Zod schema, error mapping, `resolveArea` (worker cases), wizard behaviour, routing for worker and employer (112 tests in total). Maestro: `worker-setup.yaml` and the shared `subflows/worker-wizard.yaml`; `auth-register-login.yaml` now runs the wizard and `onboarding.yaml` uses the employer role.
- Deferred: manual checklist in Expo Go and the Maestro runs.

### Iteration 2: onboarding, role choice and consents (implemented 2026-12-09, manual check pending)
- Router has three areas: `(auth)`, `(onboarding)`, `(app)`, decided by the pure function `resolveArea` (`features/auth/resolveArea.ts`). The splash screen stays up while the session or profile loads. A missing profile row or failed profile query shows an error view with "Try again" and "Sign out".
- Onboarding screens: role choice (step 1/2), consents (step 2/2), placeholder terms and privacy screens marked as draft (texts in i18n under `legal`). The role is written only by the RPC `complete_onboarding` (`features/onboarding/api.ts`); `LEGAL_VERSION = '0.1-draft'`.
- Double submit is blocked by a synchronous lock plus the disabled loading button.
- Home shows the role label (`home-role`).
- Profile data layer: `getMyProfile` / `useMyProfile` (replace `getProfile` / `useProfile`), one query key.
- UI primitives: `SelectableCard`, `Checkbox`, `StepIndicator`.
- i18n: onboarding, legal, profile error and home role keys (pl, en).
- `types/database.ts` regenerated after the migration (`profiles.role`, `app_role`, `complete_onboarding`).
- Tests: `resolveArea`, route params, error mapping, role and consents screens, route guard for onboarding and profile error (63 tests in total). Maestro: `onboarding.yaml` added, `auth-register-login.yaml` extended with onboarding.
- Deferred: manual checklist in Expo Go and the Maestro runs.

### Iteration 1: foundation, registration, login, session (done, 2026-12-08)
- Expo SDK 58 project created from the tabs template; template demo screens, `Themed` helpers, fonts and the web HTML shell removed. Light mode only.
- App config: name Staffo, slug and scheme `staffo`, bundle identifier and Android package `com.ashmedi.staffo`.
- Added: Supabase client with a persisted session (expo-sqlite localStorage) and foreground-only token refresh, TanStack Query, React Hook Form + Zod, i18next (Polish/English, follows the device language, falls back to Polish), NativeWind 4.2.7 with the theme tokens, Jest (jest-expo, React Native Testing Library), ESLint (eslint-config-expo).
- UI primitives: `Screen`, `Text`, `Button`, `TextField`, `Logo`.
- Register, login and home screens; `(auth)` and `(app)` areas protected by a route guard; sign-out clears the query cache.
- Auth error mapping to translated messages (spec 01, section 5).
- Tests: schemas, error mapping, `TextField`, register form, i18n, route guard (39 tests). Maestro flow `auth-register-login.yaml`.
- `types/database.ts` generated from the local schema.
- Verified on a phone (Expo Go): registration, login, sign-out, session after restart, language switch (pl, en, fallback to pl) and keyboard handling.
- Deferred: Maestro run of `auth-register-login.yaml` (needs a USB-connected Android phone; the emulator on the dev machine was too slow).

### Specs
- Name set to Staffo; answers to the iteration 1 questions recorded.
- Specs created: `AGENTS.md`, `00-overview.md`, `01-foundation-auth.md`.
