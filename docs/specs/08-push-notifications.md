# 08. Push notifications

> Changed by [iteration 11](11-my-shifts-and-tabs.md): new kind `shift_removed` (worker); the notifications switch is on Profil / Firma, not on the settings screen.

Status: **implemented, awaiting manual verification** (2026-12-09; automated checks green; needs an Android development build and the setup in section 4). Fixed 2026-12-10 (review F-03): a notification tapped while signed out is discarded. Changed 2026-12-10 (review Q-02): the settings switch is off until the phone permission is granted. Fixed 2026-12-10 (review F-12): permission granted in the phone settings registers the token when the app returns to the foreground. Fixed 2026-12-10 (review F-28): a signed-out phone stops receiving pushes even when the token could not be removed on the server. Fixed 2026-12-10 (review F-41): the token-change listener no longer registers in an endless loop (confirmed on a phone).
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, and specs `05` to `07`.

## 1. Goal

People learn about events without opening the app:
- a **worker** is notified of a new invitation, and when an invitation is withdrawn or an accepted request is cancelled;
- an **employer** (every member of the company) is notified when a worker accepts or declines.

Tapping a notification opens the relevant screen. Users can switch notifications off in the app.

**Platform: Android only in this iteration.** iOS needs a paid Apple Developer account; the code must not break on iOS, but it is not tested or supported yet.

## 2. Important: Expo Go is no longer enough

Remote push on Android does not work in Expo Go (per the Expo docs). From this iteration on you test with a **development build** (a custom app that contains the same JS code and keeps hot reload). Iterations 1 to 7 keep working in it. Verify any API names below against the Expo docs for the installed SDK before using them.

## 3. Backend prerequisites (not part of the app code)

1. Apply `supabase/migrations/20261209120001_push_notifications.sql`. It adds `profiles.push_enabled`, hardens `push_tokens` (direct client writes revoked), adds the queue table `notifications`, and triggers that queue notifications. Then regenerate `types/database.ts`.
2. Apply `supabase/migrations/20261210000000_push_service_role_grants.sql`. Without these grants the Edge Function cannot read tokens and notifications stay `pending` on a hosted project.
3. Deploy the Edge Function `supabase/functions/push/index.ts` and create the database webhook (section 4, steps 8 to 10).

### RPC contract

- **`register_push_token(p_token, p_platform)`**: `p_platform` is `android` or `ios`; `p_token` must look like `ExponentPushToken[...]`. A token already stored for another user moves to the caller (shared phone). At most 5 tokens per user (oldest dropped). Errors: `not_authenticated`, `invalid_platform`, `invalid_token`.
- **`unregister_push_token(p_token)`**: removes the caller's token; silently does nothing for someone else's. Error: `not_authenticated`.
- **`set_push_enabled(p_enabled)`**: switches pushes on or off for the account. Errors: `not_authenticated`, `invalid_value`.
- **Reading the switch:** `profiles.push_enabled` (boolean, default `true`), read with a normal select of the caller's own profile.

### Which events create a notification (server side)

A notification is queued only if the recipient has `push_enabled = true` and at least one token.

| Event | Recipient | `kind` |
|---|---|---|
| Company invites a worker | the worker | `invitation_received` |
| Worker accepts | every member of the company | `invitation_accepted` |
| Worker declines | every member of the company | `invitation_declined` |
| Pending invitation withdrawn (by the employer, by cancel or mark filled) | the worker | `invitation_withdrawn` |
| Request cancelled | workers who had accepted | `request_cancelled` |

Texts are Polish only for now and contain no phone numbers or addresses (the Edge Function renders them). The push `data` payload contains only `kind`, `match_id` and `request_id`.

## 4. Setup instructions (do once, Android)

Do these before or while implementing; steps 1 to 7 are done by you, not by the AI tool.

1. **Expo account and CLI:** `npm i -g eas-cli`, then `eas login`.
2. **Link the project:** in the app folder run `eas init`. It writes the `projectId` into `app.json` (`extra.eas.projectId`).
3. **Install libraries:** `npx expo install expo-notifications expo-device expo-constants expo-dev-client`. Add `"expo-notifications"` to `plugins` in `app.json`.
4. **Firebase project (free):** open the Firebase console, create a project, add an **Android app** with package name `com.ashmedi.staffo`, download `google-services.json` into the project root. The file is git-ignored; `app.config.js` uses it for local builds. For EAS builds, upload it as a file environment variable named `GOOGLE_SERVICES_JSON` in each environment you build (`eas.json` names one per profile). Do not commit service account keys.
5. **FCM V1 credentials:** Firebase console, Project settings, Service accounts, **Generate new private key** (a JSON file; keep it out of git). Then run `eas credentials`, choose Android, the `development` profile, Google Service Account, "Manage your Google Service Account Key for Push Notifications (FCM V1)", and upload the JSON.
6. **Build a development build:** `eas build:configure` (creates `eas.json`), make sure the `development` profile has `"developmentClient": true` and `"distribution": "internal"` (the committed `eas.json` sets no `android.buildType`), then run `eas build --profile development --platform android`. Install the APK on the phone from the link or QR code.
7. **Run the app:** `npx expo start --dev-client`, open the installed Staffo dev app, and connect to the dev server. (The phone must reach your Supabase URL; see the networking notes from iteration 1, or use a hosted project.)
8. **Use a hosted Supabase project for this iteration** (recommended, the free tier is enough): the database webhook and the Edge Function are simplest there. Apply all migrations to it (`supabase db push` or paste them in the SQL editor in order) and point `.env.local` at it. Running everything locally is possible (`supabase functions serve`, webhook URL `http://host.docker.internal:54321/functions/v1/push`) but I have not verified that path.
9. **Secrets and deploy:**
   - Expo dashboard, Access tokens: create a token and enable **Enhanced Security for Push Notifications**.
   - `supabase secrets set EXPO_ACCESS_TOKEN=<token> PUSH_WEBHOOK_SECRET=<long random string>`
   - `supabase functions deploy push --no-verify-jwt` (the webhook authenticates with our own secret header, not a user JWT).
10. **Database webhook:** Supabase dashboard, Database, Webhooks, Create: name `notifications_push`, table `public.notifications`, event **Insert**, type Supabase Edge Functions, function `push`, method POST, timeout 5000 ms, add HTTP header `x-webhook-secret` with the same secret. (SQL equivalent in appendix A.)

### Test in three stages

**Stage 1: token and device (no backend).** After the permission prompt the dev app logs the Expo push token (temporary log, remove before finishing). Paste it into the Expo push notifications tool and send a test. A notification must appear. If not, the problem is credentials or the build, not our code.

**Stage 2: function without the app.** Insert a row by hand (replace the user id with a worker who has a token in `push_tokens`):

```sql
insert into public.notifications(user_id, kind, data)
values ('<worker id>', 'invitation_received',
        jsonb_build_object('match_id', gen_random_uuid(), 'request_id', gen_random_uuid(),
                           'position', 'Kelner', 'starts_at', now() + interval '2 days'));

select status, error, ticket_id from public.notifications order by created_at desc limit 5;
```

The phone must show "Nowe zaproszenie: Kelner, <date>" and the row must become `sent`. If it says `failed`, the `error` column and the function logs (dashboard, Edge Functions, push, Logs) tell why: `no_tokens`, `expo_http_*`, `DeviceNotRegistered`.

**Stage 3: full flow.** Follow the manual checklist in section 10.

## 5. Scope (app)

### 5.1 Setup in code
- Android notification channel `default` created at app start (before asking for permission), name "Staffo", importance high.
- Foreground handler: show a banner while the app is open, and at the same time invalidate the invitation and request queries (`['invitations']`, `['invitation', id]`, `['request', id, 'invitations']`, `['request', id, 'contacts']` and the request list and detail keys from iteration 5), so lists update at once.
- The Expo `projectId` is read from `Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId` and passed to `getExpoPushTokenAsync`; if missing, stop with a clear developer error.
- On a simulator or emulator without Google services (`Device.isDevice` false) do nothing and do not crash.

### 5.2 Asking for permission
- Shown **once, after onboarding is finished**: for a worker after the profile wizard is saved, for an employer after the company is registered (also while awaiting verification). It is not shown if the permission is already granted or can no longer be asked. A calm full screen, route `(notifications)/prompt`: title, one-sentence benefit, **"Włącz powiadomienia"** and **"Nie teraz"**.
- "Włącz" calls the system permission prompt (Android 13+ shows it only after the channel exists). On grant: get the token, call `register_push_token`, and make sure `push_enabled` is true.
- "Nie teraz": remember the choice per user (use the existing `localStorage` polyfill) and do not ask again automatically. The settings screen stays available.
- Users who already finished onboarding before this iteration (testers) see the prompt once at the next app start.

### 5.3 Registering the token
- At every sign-in and app start, when permission is **already granted** and `push_enabled` is true: get the token and call `register_push_token` (it also refreshes `last_seen_at`). Never show a permission prompt here.
- Registration errors never block the UI. Log only the error code, never the token.
- Also register when the permission becomes granted while the app is running (for example the user returns from the phone settings).
- Listen for token changes (`addPushTokenListener`) and register the new one. Pass the token from the event to `getExpoPushTokenAsync` (`devicePushToken`) and ignore a repeat of the same token: the event also fires whenever the token is fetched, so fetching it again inside the listener loops forever.

### 5.4 Sign-out
Before signing out, call `unregister_push_token` for the current token (best effort, give up after 3 seconds), then sign out as before.

Whenever the app is signed out (sign-out, expired or revoked session), it also deletes the device's push registration: `setAutoServerRegistrationEnabledAsync(false)`, then `unregisterForNotificationsAsync()`. This needs no session, so it covers a token that could not be removed above. Offline it fails and is tried again when the app returns to the foreground while still signed out. The next sign-in registers again.

### 5.5 Settings screen (`(app)/settings.tsx`)
- Reachable from an icon in the home header (both roles).
- A switch **"Powiadomienia"**, on only when `profiles.push_enabled` is true **and** the system permission is granted.
  - Off: `set_push_enabled(false)`.
  - On: if the system permission is granted, `set_push_enabled(true)` and register the token; if it is not granted and can be asked, ask; if it is blocked, show the hint "Powiadomienia są wyłączone w ustawieniach telefonu" with a button **"Otwórz ustawienia"** (`Linking.openSettings()`).
- If sign-out lives elsewhere today, leave it there; do not move it without asking.
- States: loading, error with retry; the switch is disabled while saving.

### 5.6 Opening from a notification
Pure function `notificationTarget(data, role)` returns a route or `null`:

| `kind` | Role | Route |
|---|---|---|
| `invitation_received`, `invitation_withdrawn`, `request_cancelled` | worker | `/invitations/<match_id>` |
| `invitation_accepted`, `invitation_declined` | employer | `/requests/<request_id>` |
| `shift_reminder_24h`, `shift_reminder_2h`, `invitation_expiring` | worker | `/invitations/<match_id>` (added by iteration 12) |
| `shift_missing_workers` | employer | `/requests/<request_id>` (added by iteration 12) |
| `availability_stale` | worker | Start tab with `highlight=availability` (added by iteration 12) |
| anything else, missing or non-UUID ids, wrong role | any | `null` (open home) |

Handle taps when the app is in the background (`addNotificationResponseReceivedListener`) and when it was closed (`getLastNotificationResponse`, handled once, then cleared; the `Async` form is deprecated in the installed version). If the user is signed out, ignore the target (normal login flow applies). The route guard from earlier iterations still decides what the user may see.

**As built (2026-12-11):** for a `null` target the running app stays on the current screen instead of opening home. Open gap (review F-46).

### 5.7 Data layer
- `features/push/api.ts`: `registerPushToken`, `unregisterPushToken`, `setPushEnabled`, `getPushEnabled`.
- `features/push/hooks.ts`: `usePushEnabled`, `useSetPushEnabled`.
- `features/push/registration.ts`: permission, token and channel helpers.
- `features/push/notifications.ts`: loads `expo-notifications` lazily, and not at all in Expo Go.
- `features/push/navigation.ts`: `notificationTarget` and the query invalidation.
- `features/push/components/PushController.tsx`: the received and tap listeners.
- `features/push/setup.ts`, `storage.ts`, `unregister.ts`, `revoke.ts`: start-up setup, the "Not now" flag, token removal at sign-out, and deleting the device registration while signed out.

## 6. Out of scope

iOS support, receipts and retries (the Edge Function stores the ticket id; a later scheduled job can check receipts), expiry reminders and any scheduled jobs, notification categories and action buttons, per-event switches, quiet hours, badges, notification history inside the app, English push texts (a profile language field comes later), web push, notifications for the worker applying to requests.

## 7. Error mapping

Push problems must never block normal work.

| Code | Behaviour |
|---|---|
| `invalid_token`, `invalid_platform` | log the code, skip silently |
| `not_authenticated` or status 401 | sign the user out (as elsewhere) |
| `invalid_value` | `common.errors.unknown` message (a bug) |
| network failure while saving the switch | `common.errors.network`, the switch returns to its old value |
| permission denied by the system | hint with "Otwórz ustawienia" on the settings screen |

## 8. i18n

New namespace: `notifications`. Provide `pl` and `en`; Polish is the reference.

| Key | PL | EN |
|---|---|---|
| `notifications.prompt.title` | Nie przegap zaproszeń | Never miss an invitation |
| `notifications.prompt.body` | Powiadomimy Cię, gdy ktoś Cię zaprosi lub odpowie na zaproszenie. | We will tell you when someone invites you or answers an invitation. |
| `notifications.prompt.enable` | Włącz powiadomienia | Turn on notifications |
| `notifications.prompt.later` | Nie teraz | Not now |
| `notifications.settings.title` | Ustawienia | Settings |
| `notifications.settings.switch` | Powiadomienia | Notifications |
| `notifications.settings.blocked` | Powiadomienia są wyłączone w ustawieniach telefonu. | Notifications are turned off in your phone settings. |
| `notifications.settings.openSettings` | Otwórz ustawienia | Open settings |

The agent completes the rest. The user reviews Polish copy. Push texts themselves live in the Edge Function (Polish).

## 9. Acceptance criteria

1. The prompt appears once after onboarding; "Nie teraz" does not show it again; granting registers a token (a row in `push_tokens` for the user).
2. Stage 1 and stage 2 of section 4 work on a real Android phone.
3. Inviting a worker produces a push on the worker's phone, in the foreground (banner plus refreshed list) and in the background.
4. A worker accepting or declining produces a push for every company member.
5. Withdrawing an invitation and cancelling a request produce the pushes in section 3.
6. Tapping a notification opens the right screen for a running app and for a closed app; a wrong role or malformed data opens home.
7. The switch off stops all pushes without removing the token; on resumes them. A user with system permission blocked sees the hint and "Otwórz ustawienia".
8. Signing out removes the device token; signing in as another user on the same phone sends that user's pushes only to them.
9. Push texts and data contain no phone numbers, addresses or rates. The Expo token is never logged in the final code.
10. The client never writes `push_tokens` or `notifications` directly. Verify in code.
11. The app does not crash on an emulator without push or on iOS.
12. `npx tsc --noEmit`, `npx expo lint`, `npx jest` pass.

## 10. Tests

**Automated (Jest + RNTL, mocked `expo-notifications` and `expo-device`):**
- `notificationTarget`: each row of section 5.6, malformed ids, wrong role.
- Registration: skips when permission is not granted, skips off-device, registers when granted and enabled, never prompts at start-up, survives an API error.
- Prompt screen: "Włącz" asks permission and registers; "Nie teraz" stores the choice; not shown twice.
- Settings: switch on and off call the right RPC, rollback on error, blocked hint and `openSettings`.
- Sign-out: calls `unregister_push_token` and still signs out when it fails or times out.
- Foreground handler invalidates the expected query keys.

**End-to-end:** Maestro cannot receive real pushes. No Maestro flow in this iteration; the manual checklist covers it.

**Manual checklist (Android development build, hosted Supabase):**
- [ ] Setup steps 1 to 10 done; stage 1 (Expo tool) works.
- [ ] Stage 2 (SQL insert) shows the push and the row becomes `sent`.
- [ ] Prepare: employer account (verified, open request) on phone A, worker account on phone B (or the same phone, signing in and out).
- [ ] Worker: onboarding done, permission granted, `push_tokens` has a row.
- [ ] Employer invites the worker: phone B shows "Nowe zaproszenie"; tap opens the invitation (app in background), repeat with the app closed.
- [ ] Worker accepts: employer's phone shows "Zaproszenie zaakceptowane"; tap opens the request details.
- [ ] Worker declines another invitation: employer gets "Zaproszenie odrzucone".
- [ ] Employer withdraws a pending invitation: worker gets "Zaproszenie nieaktualne".
- [ ] Employer cancels a request with an accepted worker: worker gets "Zapytanie anulowane".
- [ ] Switch off in settings, invite again: no push. Switch on: pushes return.
- [ ] Block notifications in the phone settings: the settings screen shows the hint and the button works.
- [ ] Sign out on the phone, invite that worker: no push to the phone. Sign in as the other user: no pushes meant for the first user.
- [ ] Foreground: with the app open on the invitations list, a new invitation shows a banner and the list updates.
- [ ] Polish and English UI complete.

## 11. Decisions (2026-12-09)

| Topic | Decision |
|---|---|
| Platform | Android first; iOS when an Apple Developer account exists |
| Permission | Asked once after onboarding with a soft prompt; "Not now" is remembered |
| Events | Invitation received, accepted, declined, withdrawn, request cancelled |
| Text | Generic, no phone numbers or addresses; Polish only (my default, to be revisited with a language field) |
| Expiry reminders | Not now (they need a scheduled job, planned later) |
| Opt-out | A switch in a new settings screen (`profiles.push_enabled`) |
| Sending | Queue table filled by triggers, database webhook, Edge Function, Expo push service |
| Webhook auth | Own secret header, function deployed without JWT verification |
| Test backend | Hosted Supabase project recommended for this iteration |

**Known limitations**
- Tickets are stored but receipts are not checked yet; a push can be accepted by Expo and still fail later (dead tokens are removed only when Expo reports them at send time).
- The webhook is fire-and-forget: if the function is down, the notification stays `pending`/`failed` and is not retried.
- The Edge Function and the webhook cannot be tested locally with our SQL harness; the SQL triggers and RPCs were tested locally, the function was not run.
- Push texts are Polish whatever the app language.
- Notifications about invitations that expired are not sent.

## 12. Definition of done

All acceptance criteria met, tests green, `docs/specs/CHANGELOG.md` updated, status set to "done", deferred items listed.

---

## Appendix A. Webhook as SQL (alternative to the dashboard)

```sql
create trigger notifications_push
after insert on public.notifications
for each row execute function supabase_functions.http_request(
  'https://<project-ref>.supabase.co/functions/v1/push', 'POST',
  '{"Content-Type":"application/json","x-webhook-secret":"<secret>"}', '{}', '5000');
```

Do not commit this statement with a real secret.

## Appendix B. Useful queries

```sql
-- tokens of a user
select token, platform, last_seen_at from public.push_tokens where user_id = '<user id>';
-- recent notifications and their result
select created_at, kind, status, error from public.notifications order by created_at desc limit 20;
-- failed ones
select * from public.notifications where status = 'failed' order by created_at desc;
```
