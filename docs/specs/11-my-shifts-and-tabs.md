# 11. My shifts, cancelling a shift, bottom tabs

Status: **implemented and tested by the product owner** (2026-12-14). Automated checks pass (tsc, lint, Jest). The `push` function update (section 2) is in the repository. See "As built" at the end.
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, and specs `03`, `04`, `05`, `06`, `07`, `08`, `09`.

## 1. Goal

- A worker sees **their upcoming shifts** in one place, can add one to the calendar, open the venue in maps and **cancel** it.
- An employer sees **who is coming in the next 7 days** and can **remove** an accepted worker.
- Either side can cancel an accepted shift until it starts. The other side gets a push. A full request that loses a worker **reopens** automatically.
- The app gets **bottom tabs** (this is the iteration where earlier "no tabs" decisions end, see section 4).

## 2. Backend prerequisites (not part of the app code)

1. Apply, in this order: `backend/20261214080000_match_status_cancelled.sql` (only adds the enum value `cancelled`; it must be a separate migration) and `backend/20261214090000_shifts.sql`. Regenerate `types/database.ts`.
2. Redeploy the Edge Function `push` (new kind `shift_removed`, cancellation reasons in the text).
3. The calendar feature needs a native module, so a **new development build** is required (section 7.3).

### 2.1 RPC contract

- **`cancel_shift(p_match, p_reason, p_note default null)`**: the worker of the match or a member of the request's company cancels an **accepted** shift that has not started.
  - Worker reasons: `sick`, `other_job`, `personal`, `transport`, `other`. Company reasons: `plans_changed`, `no_longer_needed`, `other`. A reason from the other list is `invalid_reason`.
  - `p_note`: optional, trimmed, max 300 characters. **The note is stored but never returned to anyone** (the other side sees only the reason).
  - The backend records who cancelled, when, and whether it was **late** (less than 24 hours before the start). Nothing is shown in the UI yet and there are no penalties.
  - A request that was `filled` because all places were taken becomes `open` again. A request the employer marked filled early stays `filled`. A worker who cancelled is never offered again for the same request (search excludes anyone with a match for it).
  - Errors: `not_authenticated`, `match_not_found` (also for outsiders), `not_accepted`, `shift_not_active` (started, or the request is cancelled), `invalid_reason`, `note_too_long`.
- **`list_my_shifts(p_scope)`** (worker): `p_scope` is `upcoming` or `past` (else `invalid_scope`). Returns an array of **invitation objects** (same shape as `get_my_invitation` in spec 07) plus `phase`: `upcoming` | `in_progress` | `ended`.
  - `upcoming`: accepted, request open or filled, not ended; soonest first.
  - `past`: shifts that ended, cancelled shifts (either side) and shifts of cancelled requests; newest first; at most 100.
  - A shift is **ended** after `ends_at`, or 12 hours after the start when `ends_at` is null.
- **`list_upcoming_shifts()`** (employer): `[{ "request": <request object>, "phase": "upcoming"|"in_progress", "accepted": [{ "match_id", "worker_id", "first_name" }], "missing": n }]` for open or filled requests of the caller's company starting within 7 days (or in progress); soonest first; max 50. **No phone numbers.** Avatars come from `get_worker_avatars` (spec 09).
- Changed contracts (additive):
  - the invitation object has new effective statuses **`worker_cancelled`** and **`company_cancelled`**, and fields `cancel_reason`, `cancelled_at`. The existing status `cancelled` still means: the employer cancelled the whole request.
  - `list_request_invitations` rows: same two statuses and `cancel_reason`.
  - the request object has **`accepted_count`**.
  - `get_match_contacts` returns `contact_unavailable` for a cancelled shift (contacts hidden).
- New notifications: the employer's members get `shift_cancelled` when a worker cancels; the worker gets **`shift_removed`** when the company removes them. Notification `data` has `cancel_reason` and `cancelled_by`.

## 3. Bottom tabs

Use Expo Router `Tabs` (no new library). Icons from `@expo/vector-icons` (verify it is installed; if not, ask before adding). Visible labels, 44 pt targets, active colour `primary`, `tabBarHideOnKeyboard`, state kept per tab.

| Role | Tabs |
|---|---|
| Worker | **Start**, **Zmiany**, **Zaproszenia** (badge: pending count, hidden at 0), **Profil** |
| Employer | **Start**, **Zapytania**, **Firma** |

### 3.1 Route tree

```
app/(app)/
  _layout.tsx              Stack; unstable_settings = { initialRouteName: '(tabs)' }
  (tabs)/
    _layout.tsx            Tabs; the other role's tabs use href: null
    index.tsx              Start (worker or employer variant by role)
    shifts.tsx             worker: Zmiany
    invitations.tsx        worker: Zaproszenia
    profile.tsx            worker: Profil
    requests.tsx           employer: Zapytania
    company.tsx            employer: Firma
  invitations/[id].tsx     invitation and shift details (spec 07)
  requests/new.tsx, requests/[id]/index.tsx, requests/[id]/workers.tsx
  profile/edit.tsx, company/edit.tsx, photo.tsx
  settings/..., help.tsx, legal/[doc].tsx
```

Screens outside the tabs push on top of them (the tab bar is hidden there). `initialRouteName: '(tabs)'` makes "back" work after a push notification opens a details screen from a cold start. Each tab screen guards its role (wrong role: redirect to Start).

### 3.2 Where earlier content moves

| Tab | Content |
|---|---|
| Worker **Start** | availability status with "Potwierdź dostępność"; card "Najbliższa zmiana" (tap opens details; empty: short hint); teaser "Masz n zaproszeń" linking to the tab |
| Worker **Zmiany** | segmented control "Nadchodzące / Minione" (section 5) |
| Worker **Zaproszenia** | the invitations inbox from spec 07 (pending and history), unchanged |
| Worker **Profil** | profile summary, edit, visibility, photo, notifications switch, settings, help, sign out (spec 03, 08, 09, 10) |
| Employer **Start** | company card, button "Nowe zapytanie", section "Najbliższe zmiany" (section 6) |
| Employer **Zapytania** | the request list from spec 05 (with "Brakuje: n"); FAB or header button "Nowe zapytanie" |
| Employer **Firma** | company summary and edit, blocked workers, notifications switch, settings, help, sign out (spec 04, 08, 10) |

## 4. Changes to earlier specs

| Spec | Change |
|---|---|
| 03 | "No bottom tabs" is replaced by section 3; the worker home splits into Start and Profil |
| 04, 05 | Employer home splits into Start, Zapytania and Firma; request rows show "Brakuje: n" (`headcount - accepted_count`) |
| 07 | The invitations section moves to the Zaproszenia tab; the badge mapping gets `worker_cancelled` and `company_cancelled` (section 7.1) |
| 08 | Push kinds: `shift_cancelled` (employer) and `shift_removed` (worker); both open the details screen / request details. The notifications switch lives in Profil / Firma |
| 09 | The photo screen is opened from Profil |
| AGENTS.md | The structure note mentions `(tabs)` |

Add a one-line note about this at the top of each affected spec when implementing.

## 5. Worker: "Zmiany" tab and shift details

- **Nadchodzące**: cards sorted by start: date and time range, position, company, venue name and city; "W trakcie" label when `phase = in_progress`. Empty: "Nie masz nadchodzących zmian".
- **Minione**: same cards with a status label: `Zakończona`, `Anulowana przez Ciebie`, `Anulowana przez firmę`, `Zapytanie anulowane`. At most 100 (no paging). Empty: "Brak minionych zmian".
- Pull-to-refresh, refresh on open and on app foreground. Loading, error with retry.
- **Details** reuse `invitations/[id]` (spec 07). For an accepted shift not yet started it shows, besides the contacts from spec 07:
  - **Dodaj do kalendarza**: opens the system "add event" dialog with title (position and company), start, end (null: start + 8 hours), location (address) and a note. No calendar permission is requested (verify the `expo-calendar` API for the installed SDK in the docs; add the library with `npx expo install expo-calendar` after telling the user, it needs a new dev build).
  - **Otwórz w mapach**: opens a standard maps link built from the venue address (`Linking.openURL`).
  - **Anuluj udział**: dialog (section 5.1).
- After a cancellation by either side the details show a banner with the reason label and no contacts and no actions.

### 5.1 Cancel dialog (worker)

Title "Anulować udział?". Reason list (required): choroba, inna praca, sprawy osobiste, dojazd, inny powód. Optional note (counter 0/300, "Notatka nie będzie widoczna dla firmy"). If the shift starts in **less than 24 hours**, show a warning above the buttons: "Zmiana zaczyna się za mniej niż 24 godziny. Firma może mieć trudność ze znalezieniem zastępstwa." Buttons: "Anuluj udział" (danger) and "Wróć". After success: go back, refresh lists, short confirmation.

## 6. Employer

- **Start → "Najbliższe zmiany"**: from `list_upcoming_shifts`: cards with date/time, position, venue, avatars and first names of accepted workers (avatars via `get_worker_avatars`), and "Brakuje: n" when `missing > 0`. Tap opens the request details. Empty: "Brak zmian w najbliższych 7 dniach". No phone numbers here.
- **Request details (spec 05/07)**: each accepted worker row gets **Odwołaj**. The dialog is like 5.1 with the company reasons (zmiana planów, zmiana zapotrzebowania, inny powód), the optional note ("Notatka nie będzie widoczna dla pracownika") and the same 24-hour warning (text: "Zmiana zaczyna się za mniej niż 24 godziny. Pracownik może już być w drodze."). A cancelled worker shows in the invitation list as "Odwołał(a) udział" (`worker_cancelled`) or "Odwołany(a) przez firmę" (`company_cancelled`).
- A request that reopens is visible as open again with "Brakuje: n"; the existing search flow (spec 06) is used to invite someone else.
- Requests that are `filled` cannot be cancelled as a whole (existing rule); the employer removes workers one by one.

## 7. Implementation notes

### 7.1 Status mapping (mappers)

| Effective status | Badge | Actions |
|---|---|---|
| `worker_cancelled` | "Anulowana przez pracownika" (employer) / "Anulowana przez Ciebie" (worker) | none |
| `company_cancelled` | "Odwołany(a) przez firmę" (employer) / "Anulowana przez firmę" (worker) | none |

### 7.2 Files

`features/shifts/{api,hooks,schemas,mappers}.ts`, `features/shifts/components/{ShiftCard,CancelShiftDialog,UpcomingShiftsSection}.tsx`, `lib/calendar.ts`, `lib/maps.ts`, `app/(app)/(tabs)/*`. Zod validates every RPC result. Invalidate queries `shifts`, `invitations`, `requests`, `workers` after a cancellation.

### 7.3 Native build

`expo-calendar` requires a new development build: `eas build --profile development --platform android`.

## 8. i18n keys and error mapping

Namespace `shifts.*`, `tabs.*`, `cancel.*` (all labels above, reasons, banners, warnings). Error mapping: `not_accepted` "Ta zmiana nie jest już aktywna", `shift_not_active` "Zmiana już się rozpoczęła lub zapytanie anulowano", `match_not_found` "Nie znaleziono zmiany", `invalid_reason` and `note_too_long` as form errors, `not_authenticated` goes to login.

## 9. Acceptance criteria

1. The tabs of both roles match section 3; the invitation badge shows the pending count; back from a notification cold start goes to Start.
2. The worker sees upcoming and past shifts as described; "W trakcie" appears for started shifts.
3. Calendar and maps buttons work on Android.
4. Worker cancels: reason required, note optional, 24-hour warning when relevant; the employer gets `shift_cancelled`; the request reopens if it was full; contacts disappear on both sides.
5. Employer removes a worker: the worker gets `shift_removed` and sees "Anulowana przez firmę".
6. A started shift cannot be cancelled (clear message).
7. Employer Start shows the next 7 days with avatars, names and "Brakuje: n", no phones.
8. The note is never displayed anywhere.
9. Loading, empty and error states exist everywhere; strings are in i18n.

## 10. Tests

- Jest: mappers (statuses, phases, labels, "Brakuje"), Zod schemas, `CancelShiftDialog` (reason required, counter, warning only below 24 h), calendar/maps URL helpers, tab visibility per role.
- Maestro: worker accepts an invitation, sees it in Zmiany, cancels; employer sees the reopened request. Employer removes a worker.
- Backend tests are in the migration folder's README (scenarios: both sides cancel, reopen rule, early-filled stays filled, started, outsiders, cancelled request, contacts hidden).

### Manual checklist

- [ ] Two devices (worker, employer) on Android with a fresh dev build
- [ ] Accept, then cancel as worker with a late warning, check push and reopening
- [ ] Remove a worker as employer, check push
- [ ] Add to calendar, open maps
- [ ] Past tab shows all cancelled variants
- [ ] Tabs after a cold start from a notification

## 11. Decisions

| Topic | Decision |
|---|---|
| Who may cancel | Both sides, until the start; no penalties; late flag (under 24 h) stored but not shown |
| Notes | Stored, never shown |
| Re-invite | A cancelled worker is not offered for the same request again |
| Filled request | Reopens only if it was full; early "filled" stays |
| Past shifts | Last 100, ended = `ends_at` or start + 12 h |
| Calendar | System dialog, no permission |
| Employer overview | 7 days, no phones |

## 12. Out of scope

Shift reminders (iteration 12), "I'm running late", no-show reports, penalties and ratings, showing cancellation statistics, restoring withdrawn invitations, week/month calendar view, chat.

## 13. Suggested slices

A tabs shell and moving existing content (no backend changes); B worker Zmiany and details actions; C cancelling (both sides) and employer Start/"Brakuje".

## 14. As built (2026-12-14)

| Topic | What was done |
|---|---|
| Employer label for a worker's cancellation | "Odwołał(a) udział" (section 6), not the label in the 7.1 table (decided 2026-12-14) |
| Notifications switch | directly on Profil / Firma. Settings keeps the account (e-mail, blocked, delete), legal texts and version; Help and Sign out are on the tab; the gear is gone (decided 2026-12-14) |
| Tab icons | `@expo/vector-icons` (Ionicons), added |
| Active tab | `primary` is the background of the active tab, with dark icon and label: lime text on white cannot be read |
| Calendar | `createEventInCalendarAsync` from `expo-calendar/legacy`; the calendar permissions the library adds are removed with `android.blockedPermissions` in `app.json` |
| Cancel reason | shown to both sides: under the row in the request details, and in the banner of the shift details |
| "Brakuje: n" | open and filled requests only, when n > 0; also on the request details |
| Blocked workers | a button on Firma (section 3.2), and still in Settings |
| Migrations | they are in `supabase/migrations/`, not `backend/` |

**Closed:** `supabase/functions/push/index.ts` now handles `shift_removed` and adds the cancellation reason to both shift texts (added by the product owner; the wording is not specified in this spec).
