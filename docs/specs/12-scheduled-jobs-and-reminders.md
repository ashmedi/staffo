# 12. Scheduled jobs, reminders and fresh availability

Status: **implemented, manual test pending** (2026-12-15). Automated checks pass (tsc, lint, Jest). The migrations, the `push` function and the regenerated types are in place on the hosted project; `pg_cron` and the manual tests of section 3 are for the owner to confirm. See "As built" at the end.
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, and specs `03`, `07`, `08`, `11`.

## 1. Goal

- Reminders that make shifts actually happen: workers get a push 24 hours and 2 hours before an accepted shift; employers are nudged on the morning of a shift that still lacks workers; workers are reminded before an invitation expires.
- Availability stays fresh: a worker who has not confirmed availability for 7 days gets a push that opens the app on a **one-tap confirmation**.
- Push texts follow the user's language (Polish or English).
- The database does its housekeeping on a schedule (`pg_cron`).

Mostly backend. The app changes are small (section 4).

## 2. Backend and service prerequisites (not part of the app code)

Tested on the **hosted** Supabase project (decision), after the SQL was checked locally.

1. Apply `backend/20261216090000_scheduled_jobs.sql` (language, new notification kinds, reminder ledger, job functions).
2. Redeploy the Edge Function `push` (English texts, five new kinds).
3. In the Supabase dashboard enable **pg_cron** (Database, Extensions), then apply `backend/20261216100000_schedule_cron.sql`. It registers the job `staffo-jobs` every 5 minutes and can be run again safely.
4. Regenerate `types/database.ts`.

Check the schedule (SQL editor): `select jobid, jobname, schedule, active from cron.job;` and the runs: `select status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;`.

### 2.1 What the jobs do (`private.run_scheduled_jobs()`)

| Job | Rule |
|---|---|
| Expiry | Pending invitations past `expires_at` become `expired`; open requests past their start become `expired` (the read-time logic of earlier iterations stays, so nothing changes for users) |
| Worker, 24 h | Accepted shift, request open or filled, start within 24 h (and more than 2 h away); only if the shift was accepted at least 24 h before the start |
| Worker, 2 h | Accepted shift starting within the next 2 hours |
| Employer, missing workers | From 08:00 Warsaw time on the day of an open request with free places; one push per company member |
| Worker, invitation expiring | Pending invitation from a company that expires within 2 hours (request still open) |
| Worker, availability | Visible worker, status not `unavailable`, not confirmed for 7 days; at most one push per 7 days |
| Cleanup | Notifications older than 30 days, push tokens not seen for 60 days, old reminder ledger rows |

General rules:
- Each reminder is sent **at most once** (ledger `reminder_log`; the availability nudge once per 7 days).
- **Quiet hours** 21:00 to 07:00 Warsaw time: reminders are not queued; they are queued at the first run after 07:00 if still relevant. Instant events (invitation, accept, cancellation) are never delayed.
- Nothing is queued or logged for a user who disabled pushes or has no token; a reminder can still go out later.
- Cancelled shifts and cancelled requests get no reminders.
- A run handles at most 500 items per kind, so the first run after deployment may spread the availability nudges over a few runs.

### 2.2 New and changed RPC and notification kinds

- **`set_language(p_language)`**: `pl` or `en`. Errors: `not_authenticated`, `invalid_language`. Stored in `profiles.language` (default `pl`; it cannot be written directly).
- New notification kinds: `shift_reminder_24h`, `shift_reminder_2h` (data: `match_id`, `request_id`, `position`, `starts_at`), `shift_missing_workers` (employer; data: `request_id`, `position`, `starts_at`, `missing`), `invitation_expiring` (worker; data as the invitation), `availability_stale` (no data).
- A stored `expired` status now appears on invitations: responding to one returns `not_pending` (it used to be `invitation_expired` until the job ran). The app must show the same "invitation expired" message for both codes.
- Unchanged: all RPCs from earlier iterations.

## 3. Manual testing of the jobs (hosted)

`private.run_scheduled_jobs(p_now)` can be run by hand in the SQL editor. The argument changes only the clock of the **reminders** (expiry and cleanup always use the real time), but the pushes are real. Test with your own two accounts.

1. **Language**: in the app switch the language, check `select language from profiles where id = '<uid>'`, trigger any push and check the text language.
2. **2 h reminder**: accept a shift that starts in about 90 minutes (outside quiet hours), wait up to 5 minutes, or run `select private.run_scheduled_jobs();`.
3. **24 h reminder**: accept a shift for tomorrow, then `update matches set responded_at = responded_at - interval '2 days' where id = '<match>'`, run the job.
4. **Employer, missing workers**: request for today with `headcount` 2 and one accepted worker; run after 08:00.
5. **Invitation expiring**: `update matches set expires_at = now() + interval '90 minutes' where id = '<match>'`, run the job.
6. **Availability**: `update worker_profiles set availability_confirmed_at = now() - interval '8 days' where user_id = '<uid>'`, run the job, tap the push, confirm with one tap; the next run sends nothing.
7. **Quiet hours**: `select private.run_scheduled_jobs(now()::date + time '23:00')` returns `{"quiet_hours": true}` for the reminders.
8. **Idempotency**: run the job twice; the second run queues nothing.

## 4. App changes

- **Language sync**: call `set_language` after login and whenever the user changes the language (once per change; ignore errors silently, retry on next app start).
- **Token freshness**: call `register_push_token` on every app start while signed in (it refreshes `last_seen_at`; tokens unused for 60 days are removed). Check that spec 08 already does this; if not, add it.
- **Notification taps** (extend the handler from spec 08):
  - `shift_reminder_24h`, `shift_reminder_2h`, `invitation_expiring` open `invitations/[id]` (`match_id`);
  - `shift_missing_workers` opens `requests/[id]` (`request_id`);
  - `availability_stale` opens the worker **Start** tab and shows the availability card highlighted.
- **One-tap confirmation**: the Start tab (spec 11) already has "Potwierdź dostępność". After an `availability_stale` tap the card is scrolled into view and the button works without any further dialog. Success: short confirmation "Dziękujemy, dostępność potwierdzona", the card returns to its normal state.
- **Error mapping**: `not_pending` and `invitation_expired` both show "To zaproszenie wygasło lub nie jest już aktualne"; `invalid_language` is not shown to the user.
- No new screens and no new libraries.

## 5. i18n

Keys: `availability.confirmedThanks`, `invitations.expiredOrGone`. The push texts are in the Edge Function (Polish and English), not in the app.

Push texts (Polish / English): "Zmiana jutro" / "Shift tomorrow"; "Zmiana za 2 godziny" / "Shift in 2 hours"; "Brakuje pracowników na dziś" / "Workers missing today"; "Zaproszenie wkrótce wygaśnie" / "Invitation expires soon"; "Czy nadal jesteś dostępny(a)?" / "Still available?".

## 6. Acceptance criteria

1. The job runs every 5 minutes on the hosted project and its runs are visible in `cron.job_run_details`.
2. Each of the five reminder types arrives once, at the expected time, in the user's language.
3. No reminder arrives during quiet hours; one that is still relevant arrives after 07:00.
4. No reminder for a cancelled shift, a cancelled request, or a user with pushes disabled.
5. Tapping each push opens the right screen (also from a cold start); the availability push leads to one-tap confirmation.
6. After confirming, no new availability push for 7 days.
7. An invitation that expired shows the same message whether it was expired by the job or not.
8. Language changes in the app are reflected in later pushes.

## 7. Tests

- Jest: notification-tap routing for the new kinds, language sync called after login and on change (mocked), error mapping for `not_pending`/`invitation_expired`, availability card state after a tap.
- Maestro: none needed (pushes cannot be automated); the manual section 3 replaces it.
- Backend scenarios (checked on a local Postgres, see the migration notes): quiet-hour boundaries, once-only behaviour, the 24 h rule for late acceptances, cancelled shifts, disabled pushes, availability 7-day cycle, expiry job, cleanup, privileges (clients cannot call the jobs or read the ledger).

## 8. Decisions

| Topic | Decision |
|---|---|
| Schedule | `pg_cron` every 5 minutes calling one SQL function; job logic in SQL so it can be tested |
| Reminder times | Worker 24 h and 2 h; employer 08:00 on the day; invitation 2 h before expiry |
| Quiet hours | 21:00 to 07:00 Warsaw time for reminders only |
| Availability nudge | After 7 days without confirmation, at most weekly |
| Language | `profiles.language` (pl/en), set by the app |
| Retention | Notifications 30 days, tokens 60 days unseen |
| Push receipts | Not in this iteration (known limitation) |
| Testing | On the hosted project, with a manual `run_scheduled_jobs(p_now)` |

## 9. Known limitations

No push receipts (dead tokens are removed only when the send fails with `DeviceNotRegistered`), no per-kind notification settings, reminders are fixed at one time zone (Warsaw), the job cannot be tested locally in the CLI because `pg_cron` is not run there (call the function by hand), no staleness warning for employers.

## 10. Out of scope

Email or SMS reminders, notification action buttons, per-user quiet hours, "I'm running late", no-show detection, reminders to employers about unanswered invitations, scheduled reports.

## 11. Suggested slices

A language (`set_language`, push texts); B reminders and tap routing; C availability one-tap flow; D cron registration and hosted testing.

## 12. As built (2026-12-15)

- **Language sync:** `features/language` (`api.ts` `setLanguage`, `hooks.ts` `useSyncLanguage`), called from the root navigator. The app has no language switcher: it follows the phone's language (`LanguageSync` in `app/_layout.tsx`), so "the user changes the language" means the phone language changes while the app runs. It sends once after sign-in and once per change; a failure is ignored and the next app start tries again. Manual test 1 therefore changes the phone language.
- **Token freshness:** already done by spec 08 (`usePushRegistration` registers at every start while push is on and permitted). No change.
- **Taps:** the three worker reminders open `invitations/[id]`; `shift_missing_workers` opens `requests/[id]`; `availability_stale` navigates (not pushes) to the Start tab with `highlight=availability`, so no second tab bar is stacked. Cold start and background taps use the same code (`openNotificationTarget`).
- **One-tap confirmation:** the Start tab highlights the card (lime border) and scrolls it into view (`Screen` got `scrollToY`). "Potwierdź dostępność" confirms with no dialog, shows the toast `availability.confirmedThanks` and clears the highlight. The toast is shown after every confirmation, not only after the push.
- **Errors:** `not_pending` and `invitation_expired` both give `invitations.expiredOrGone`; the older keys `invitations.errors.expired` and `.notPending` were removed. `invalid_language` is never shown.
- **Backend, done outside the app code:** migrations `20261216090000` and `20261216100000` applied by the owner; migration `20261216110000_push_language_grant.sql` (`grant select (language) on public.profiles to service_role`, needed so `push` can read the language) and the updated `push` function (Polish and English texts for twelve kinds, language from `profiles.language`) applied and deployed on request; `types/database.ts` regenerated.
- **Not done:** checking `cron.job` / `cron.job_run_details`, and the manual tests of section 3.
