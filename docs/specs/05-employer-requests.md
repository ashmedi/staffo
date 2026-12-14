# 05. Employer requests

> Changed by [iteration 11](11-my-shifts-and-tabs.md): the request list is on the Zapytania tab and its rows show "Brakuje: n"; accepted workers can be removed from the request details.

Status: **implemented, awaiting manual verification** (2026-12-09). Automated checks pass (tsc, lint, Jest: 239 tests). Not yet done: the manual checklist in Expo Go (it needs a verified employer) and the Maestro run (`employer-request.yaml`, see `.maestro/README.md`). Changed 2026-12-10 (review Q-01): a failed load of the request details offers a retry instead of "Request not found".
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, and specs `01` to `04`.

## 1. Goal

A **verified employer** describes a concrete need as a request ("a waiter on Saturday, 15:00-23:00, 35 PLN/h"), sees all their requests, and can close one (cancel it or mark it as filled). Searching for workers and sending invitations come in iteration 6.

## 2. Backend prerequisites (not part of this iteration)

Apply `supabase/migrations/20261209090000_requests.sql` after the earlier migrations. It:
- **removes the client's direct write access** to `requests` (this also closes the gap where an unverified employer could insert requests),
- limits `headcount` to at most 20,
- adds five RPC functions: `create_request`, `cancel_request`, `mark_request_filled`, `list_my_requests`, `get_my_request`.

Then regenerate `types/database.ts`. If the functions are missing from the types, stop and tell the user.

### RPC contract

**`create_request`**: creates a request for the caller's company at the company's first venue (the app does not send a venue). Returns the new request id.

| Parameter | Type | Rule |
|---|---|---|
| `p_position_id` | int | a position of an active industry |
| `p_cooperation` | `single_shift`, `casual`, `permanent` | |
| `p_starts_at` | timestamptz | in the future, at most 90 days ahead |
| `p_ends_at` | timestamptz or null | required for `single_shift` and `casual`; must be after the start when given |
| `p_rate` | numeric | PLN per hour, greater than 0 and at most 9999 |
| `p_headcount` | smallint | 1-20 |
| `p_min_experience_months` | smallint | 0-1200 |

The company must be verified. A new request has status `open` and `is_urgent = false`.

**`cancel_request(p_request)`** and **`mark_request_filled(p_request)`**: only for a request of the caller's company that is `open` and has not started yet. Pending invitations of that request (iteration 6) are withdrawn.

**`list_my_requests()`** returns an array (up to the 200 most recent requests of the caller's company, newest first). **`get_my_request(p_request)`** returns one object, or `null` when it does not exist or belongs to another company. Shape:

```json
{
  "id": "uuid", "position_id": 1, "cooperation": "single_shift",
  "starts_at": "2026-12-12T15:00:00+01:00", "ends_at": "2026-12-12T23:00:00+01:00",
  "rate": 35.00, "headcount": 2, "min_experience_months": 12,
  "status": "open", "created_at": "...",
  "location": {"id": "uuid", "name": "Kazimierz", "address": "ul. Długa 1", "city": "Kraków"}
}
```

`status` is the **effective** status: `open`, `filled`, `cancelled`, or `expired` (an open request whose start time has passed).

**Error codes** (the exception message is exactly one of these): `not_authenticated`, `no_company`, `company_not_verified`, `no_location`, `invalid_position`, `invalid_cooperation`, `start_in_past`, `start_too_far`, `end_required`, `invalid_end`, `invalid_rate`, `invalid_headcount`, `invalid_experience`, `request_not_found`, `not_open`.

## 3. Scope

### 3.1 Routing

No new top-level state. The employer routes live in `(app)` and are reachable only by employers; a worker who opens one of them (deep link, back navigation) is redirected to home. Use the router's protected-routes mechanism with the role from the profile query.

```
app/(app)/
  index.tsx              employer home: company card + "My requests" (extended)
  requests/
    new.tsx              create form; optional param ?from=<request id>
    [id].tsx             request details (moved to [id]/index.tsx in iteration 6)
```

### 3.2 Employer home (`(app)/index.tsx`, employer only)
Below the company card from iteration 4 (the "coming soon" note is removed):
- A primary button **"Nowe zapytanie" / "New request"**.
- A section **"Moje zapytania" / "My requests"** with a two-option switch **"Aktywne" / "Active"** and **"Archiwum" / "Archive"**.
  - Active: effective status `open`, sorted by start time, soonest first.
  - Archive: `filled`, `cancelled` and `expired`, sorted by start time, newest first.
- Each row shows: position, cooperation type, date and time range, rate per hour, headcount, and a status badge. A tap opens the details.
- Empty states: "Nie masz jeszcze zapytań" with a hint to create one, and "Archiwum jest puste".
- Pull-to-refresh refetches the list. The list is loaded in one call (`list_my_requests`); no pagination in this iteration.

### 3.3 New request form (`requests/new.tsx`)
A single scrolling form with the sections below and a sticky "Utwórz zapytanie" button.

- **Venue** (read-only line): the company's first venue (name, address) from `get_my_company()`.
- **Position:** single choice, chips from the `positions` table (same as in iteration 3).
- **Cooperation type:** three selectable cards:

| Value | PL | EN |
|---|---|---|
| `single_shift` | Jednorazowa zmiana | Single shift |
| `casual` | Praca dorywcza | Casual work |
| `permanent` | Na stałe | Permanent |

- **When** depends on the cooperation type. Times are interpreted in the device's local time zone and sent as ISO timestamps with offset.

| Type | Inputs | Result |
|---|---|---|
| `single_shift` | date, start time, end time | `starts_at` = date + start time; `ends_at` = the same date + end time. If the end time is not later than the start time, the end is on the **next day**, and a hint says "Koniec następnego dnia" / "Ends the next day" |
| `casual` | start date, start time, end date, end time | both timestamps as entered; the end must be after the start |
| `permanent` | start date, start time | `ends_at` is null. The end is **not offered** in this iteration |

- **Rate per hour (PLN):** required, numeric, comma or dot accepted, greater than 0 and at most 9999, at most two decimals. For permanent work the label stays "hourly" (monthly pay is not supported yet); show helper text "Stawka godzinowa" / "Hourly rate".
- **Headcount:** stepper 1-20, default 1.
- **Minimum experience:** single choice, default "Bez wymagań":

| PL | EN | Months sent |
|---|---|---|
| Bez wymagań | No requirement | 0 |
| Od 6 mies. | From 6 months | 6 |
| Od 1 roku | From 1 year | 12 |
| Od 2 lat | From 2 years | 24 |
| Od 5 lat | From 5 years | 60 |

- **Client validation (mirrors the backend):** the start must be in the future and at most 90 days ahead; for `single_shift` and `casual` the end is required and after the start; position, cooperation type and rate are required.
- **Submit:** calls `create_request`; the button is disabled while running (no double submit). On success invalidate the requests queries and **replace** the screen with the new request's details (`router.replace`).
- **"Create similar":** when opened with `?from=<id>`, prefill position, cooperation type, rate, headcount and minimum experience from that request. Dates and times start empty. If the source request cannot be loaded, show an empty form.

### 3.4 Request details (`requests/[id].tsx`)
- Loads `get_my_request(id)`. `null` (or `request_not_found`) shows a "Request not found" view with a back button. Any other error shows its message with "Try again" and a back button; if the request is already on screen, it stays and the message is shown above it.
- Shows: status badge, position, cooperation type, venue (name, address, city), date and time (a range for single shift and casual, "od <date>" for permanent), rate, headcount and minimum experience.
- **Actions when the status is `open`:**
  - **"Oznacz jako obsadzone" / "Mark as filled"** (confirmation dialog) calls `mark_request_filled`.
  - **"Anuluj zapytanie" / "Cancel request"** (confirmation dialog, destructive style) calls `cancel_request`.
  - After either action refetch and show the new status; stay on the screen.
- **Always:** **"Utwórz podobne" / "Create similar"** opens the form prefilled (see 3.3).
- **"Znajdź pracowników" / "Find workers"**: enabled for an open request, disabled otherwise (iteration 6 replaced the original disabled "Coming soon" button).
- If the server answers `not_open` (the status changed in the meantime), refetch and show the current status with a short message.

### 3.5 Data layer
- `features/requests/schemas.ts`: Zod schema for the form (discriminated by cooperation type) and for the RPC responses (validate at runtime).
- `features/requests/mappers.ts`: pure functions: combine date and time into `starts_at` and `ends_at` for each cooperation type (including the next-day rule), form to RPC parameters, experience options, and a helper that groups requests into active and archive.
- `features/requests/api.ts`: `listMyRequests`, `getMyRequest`, `createRequest`, `cancelRequest`, `markRequestFilled`.
- `features/requests/hooks.ts`: `useMyRequests`, `useMyRequest(id)`, `useCreateRequest`, `useCancelRequest`, `useMarkRequestFilled`. Query keys `['requests']` and `['request', id]`, both invalidated after every mutation.
- Reuse `useMyCompany` (for the venue line), `usePositions` and the date field from iteration 3.

### 3.6 UI primitives
Reuse the existing ones. Add:
- `TimeField` (the same pattern as `DateField`, time mode).
- `Stepper` (minus, value, plus; minimum and maximum; accessible labels).
- `SegmentedSwitch` (two options, used for Active and Archive).
- `StatusBadge` built on the existing `Badge`: green `open`, blue `filled`, grey `cancelled`, amber `expired`.

## 4. Out of scope

Editing a request, an urgent flag and the "I need someone right now" feature, searching workers and invitations (iteration 6), automatic marking as filled when enough workers accept (dropped for good in iteration 7), more than one venue, choosing a venue, monthly pay, an end date for permanent work, a scheduled job that expires requests (expiry is calculated when read), limits on the number of active requests, pagination, bottom tabs, push notifications.

## 5. Error mapping

| Code | Message key | Where shown |
|---|---|---|
| `start_in_past`, `start_too_far` | `requests.errors.startInvalid` | date field |
| `end_required`, `invalid_end` | `requests.errors.endInvalid` | end field |
| `invalid_rate` | `requests.errors.invalidRate` | rate field |
| `invalid_headcount` | `requests.errors.invalidHeadcount` | headcount |
| `company_not_verified` | `requests.errors.notVerified` (refetch the company; the route guard handles navigation) | error banner |
| `request_not_found` | show the "not found" view | details |
| `not_open` | `requests.errors.notOpen`, then refetch | details |
| `no_company`, `no_location`, `invalid_position`, `invalid_cooperation`, `invalid_experience` | `requests.errors.generic` (log the code in development) | error banner |
| `not_authenticated` or status 401 | sign the user out | login screen |
| network failure | `common.errors.network` | error banner |
| anything else | `common.errors.unknown` | error banner |

## 6. i18n

New namespace: `requests`. Provide `pl` and `en`; Polish is the reference. Minimum keys:

| Key | PL | EN |
|---|---|---|
| `requests.home.title` | Moje zapytania | My requests |
| `requests.home.new` | Nowe zapytanie | New request |
| `requests.home.active` | Aktywne | Active |
| `requests.home.archive` | Archiwum | Archive |
| `requests.home.emptyActive` | Nie masz jeszcze zapytań. Utwórz pierwsze, żeby znaleźć dostępnych ludzi. | You have no requests yet. Create one to find available people. |
| `requests.home.emptyArchive` | Archiwum jest puste | The archive is empty |
| `requests.form.title` | Nowe zapytanie | New request |
| `requests.form.venue` | Lokal | Venue |
| `requests.form.position` | Stanowisko | Position |
| `requests.form.cooperation` | Rodzaj współpracy | Type of cooperation |
| `requests.form.date` | Data | Date |
| `requests.form.startTime` | Od godziny | From |
| `requests.form.endTime` | Do godziny | Until |
| `requests.form.endsNextDay` | Koniec następnego dnia | Ends the next day |
| `requests.form.endDate` | Data zakończenia | End date |
| `requests.form.rate` | Stawka (zł/h) | Rate (PLN/h) |
| `requests.form.rateHelp` | Stawka godzinowa | Hourly rate |
| `requests.form.headcount` | Liczba osób | Number of people |
| `requests.form.experience` | Minimalne doświadczenie | Minimum experience |
| `requests.form.submit` | Utwórz zapytanie | Create request |
| `requests.cooperation.single_shift` | Jednorazowa zmiana | Single shift |
| `requests.cooperation.casual` | Praca dorywcza | Casual work |
| `requests.cooperation.permanent` | Na stałe | Permanent |
| `requests.status.open` | Aktywne | Active |
| `requests.status.filled` | Obsadzone | Filled |
| `requests.status.cancelled` | Anulowane | Cancelled |
| `requests.status.expired` | Wygasłe | Expired |
| `requests.details.markFilled` | Oznacz jako obsadzone | Mark as filled |
| `requests.details.cancel` | Anuluj zapytanie | Cancel request |
| `requests.details.similar` | Utwórz podobne | Create similar |
| `requests.details.find` | Znajdź pracowników | Find workers |
| `requests.details.confirmCancel` | Anulować to zapytanie? | Cancel this request? |
| `requests.details.confirmFilled` | Oznaczyć zapytanie jako obsadzone? | Mark this request as filled? |

The agent completes the rest (including validation messages and the experience labels from section 3.3). The user reviews Polish copy.

## 7. Acceptance criteria

1. A verified employer sees "New request" and "My requests" on home; a worker never sees them and is redirected from employer routes.
2. A valid request is created for each cooperation type, and the database row has the expected `starts_at`, `ends_at` (null for permanent), `rate`, `headcount`, `min_experience_months`, `status = open` and the company's venue.
3. A single shift with an end time not later than the start time ends on the next day, and the form shows the hint.
4. The form rejects: a start in the past, a start more than 90 days ahead, a missing or earlier end (single shift and casual), a missing or non-positive rate, a headcount outside 1-20. Messages are inline and translated.
5. After creating, the user lands on the new request's details, and the request appears in "Active" on home.
6. "Mark as filled" and "Cancel request" ask for confirmation, change the status, and move the request to the archive. Neither action is offered for a request that is not open.
7. An open request whose start time has passed is shown as "Wygasłe" in the archive, and the actions are not offered.
8. "Create similar" prefills position, cooperation type, rate, headcount and experience, and leaves dates empty.
9. The "Find workers" button is visible but disabled. (Superseded by iteration 6, criterion 1.)
10. The client never writes the `requests` table directly; all writes use the RPC functions. Verify in code.
11. All text is available in Polish and English; the form works on a small phone with the keyboard open.
12. `npx tsc --noEmit`, `npx expo lint`, `npx jest` and the Maestro flow pass.

## 8. Tests

**Automated (Jest + RNTL):**
- `mappers`: date and time to `starts_at` and `ends_at` for each cooperation type, including the next-day rule, a casual range over several days, and permanent with a null end; grouping into active and archive; form to RPC parameters.
- Zod schema: each validation rule in section 3.3, per cooperation type.
- Form: shows the right inputs per cooperation type; the hint appears on the next-day case; "Create similar" prefill; submit disabled while running.
- Details: actions visible only for status `open`; the disabled "Find workers" button; the `not_open` handling.
- Home: active and archive lists and the empty states; a worker does not see the section.
- Error mapping: each row of section 5.

**End-to-end (Maestro):** `.maestro/employer-request.yaml`: sign in as a **verified test employer** (document in `.maestro/README.md` how to prepare one), create a single-shift request, see it in "Active", open it, mark it as filled, see it in "Archive". `testID`s: `new-request`, `request-tab-active`, `request-tab-archive`, `request-position-<slug>`, `request-coop-<value>`, `request-date`, `request-start-time`, `request-end-time`, `request-rate`, `request-headcount-plus`, `request-submit`, `request-row-<id>`, `request-mark-filled`, `request-cancel`, `request-similar`, `request-find`.

**Manual checklist (Expo Go):**
- [ ] Create a single shift for tomorrow, 18:00-23:00; see it in "Active".
- [ ] Create one that ends after midnight (for example 20:00-02:00) and check the next-day hint and the saved end time in Studio.
- [ ] Create a casual request over three days and a permanent one.
- [ ] Try a start in the past and a start 91 days ahead.
- [ ] "Create similar" from an existing request.
- [ ] Mark one as filled and cancel another; both move to "Archive".
- [ ] Check an expired request: in Studio set `starts_at` of an open request to the past, refresh the app, and see "Wygasłe".
- [ ] Optional backend check: call `create_request` as an unverified employer (for example with curl); expect `company_not_verified`.
- [ ] Airplane mode on submit shows the network message.
- [ ] English and Polish both complete.

## 9. Decisions (2026-12-09)

| Topic | Decision |
|---|---|
| Date fields | All three types share start date and time. End is required for single shift and casual; an overnight single shift ends the next day. **Permanent work has no end in this iteration** (the field is not offered) |
| Pay | Hourly PLN for all types |
| Limits | Start in the future and at most 90 days ahead; end after start; headcount 1-20; no maximum duration; no limit on active requests |
| Editing | Not supported; cancel and use "Create similar" |
| Closing | Employer can mark as filled or cancel; expiry is calculated when read; there is no automatic "filled" (decided in iteration 7) |
| Urgent flag | Not in the form |
| Venue | The company's first (only) venue, chosen automatically |
| Writes | Requests are written only through the RPC functions |
| Known limitation | The existing search checks availability only on the start date, so multi-day casual requests are matched by their first day only (revisit in iteration 6) |

## 10. Definition of done

All acceptance criteria met, tests green, `docs/specs/CHANGELOG.md` updated, status set to "done", deferred items listed.
