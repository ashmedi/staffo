# 07. Worker invitations and contacts

> Changed by [iteration 11](11-my-shifts-and-tabs.md): the inbox is on the Zaproszenia tab; new statuses `worker_cancelled` and `company_cancelled`; an accepted shift can be cancelled from the details.

Status: **implemented, awaiting manual verification** (2026-12-09). Automated checks pass (tsc, lint, Jest). Not yet done: the manual checklist in Expo Go (needs a verified employer, a request with headcount 2 and three invited workers) and the Maestro runs (`worker-respond.yaml`, `employer-sees-contact.yaml`, see `.maestro/README.md`).
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, and specs `01` to `06`.

## 1. Goal

A worker sees the invitations companies sent them, opens one, and **accepts or declines** it. After accepting, the worker sees the employer's contact (name and phone), and the employer sees the worker's first name and phone on the invitation row. A match is consent to contact, not employment.

Workers are not notified yet (push is iteration 8): they see invitations when they open the app, pull to refresh, or return to the app.

## 2. Backend prerequisites (not part of this iteration)

Apply `supabase/migrations/20261209110000_invitation_responses.sql` and then `20261209120000_respond_match_no_autofill.sql` (2026-12-09 change: accepting does not fill the request) after the earlier migrations. Together they:
- replace `respond_match` with a checked version (locks the request, checks expiry, that the request is open, the company is verified and there is no overlapping accepted shift; it never fills the request),
- add `list_my_invitations`, `get_my_invitation`, `list_request_contacts`,
- **replace `get_match_contacts`** (the return type changed: now a JSON array).

Then regenerate `types/database.ts`. If the functions are missing, stop and tell the user.

### RPC contract

**Invitation object** (`list_my_invitations`, `get_my_invitation`):

```json
{
  "match_id": "uuid",
  "status": "pending",
  "expires_at": "...", "created_at": "...", "responded_at": null,
  "request": { "id": "uuid", "position_id": 1, "cooperation": "single_shift",
               "starts_at": "...", "ends_at": "...", "rate": 35.00 },
  "company": { "name": "Firma A" },
  "location": { "name": "Lokal A", "address": "Długa 1", "city": "Kraków" }
}
```

`status` is the effective status: `pending`, `accepted`, `declined`, `withdrawn`, `expired` (pending past `expires_at`) or `cancelled` (accepted, but the employer cancelled the request). `ends_at` may be null (permanent work).

- **`list_my_invitations()`**: array, newest first, up to 100, only invitations sent by companies.
- **`get_my_invitation(p_match)`**: one object, or `null` if it does not exist or is not the caller's.
- **`respond_match(p_match, p_accept)`**: returns nothing. Accepting is checked (below). Declining is always allowed for a pending, not expired invitation. Both are final.
  - Errors: `not_authenticated`, `invalid_answer`, `match_not_found` (also when the caller is not the responding side), `not_pending`, `invitation_expired`, `request_not_open`, `company_not_verified`, `overlap`.
  - Accepting never changes the request: the headcount is a target, not a limit. Any number of workers can accept, and only the employer closes the request (`mark_request_filled` or `cancel_request`).
- **`get_match_contacts(p_match)`**: array `[{ "role": "employer" | "worker", "first_name": "...", "phone": "+48..." }]`. For the worker: the company's members. For a company member: the worker. Errors: `not_authenticated`, `match_not_found`, `contact_unavailable` (not accepted, or the request is cancelled).
- **`list_request_contacts(p_request)`** (employer): `[{ "match_id", "worker_id", "first_name", "phone" }]` for accepted matches; `[]` for a cancelled request; error `request_not_found`.

## 3. Scope

### 3.1 Routing

```
app/(app)/
  index.tsx                worker home (iteration 3) + "Invitations" section
  invitations/
    [id].tsx               invitation details (worker only)
```

Worker-only protection works as for the employer routes in iteration 5 (an employer opening the route is redirected home).

### 3.2 Worker home: invitations section
- Section "Zaproszenia" with a count badge of pending (not expired) invitations. No tabs.
- Segmented control **"Oczekujące | Historia"**:
  - *Pending*: `pending`, soonest expiry first.
  - *History*: everything else, newest first.
- Row: company name, position, date and time range, venue name, status badge (history only), "Wygasa: <date and time>" (pending only). Tap opens details.
- Refetch on screen focus, pull-to-refresh and when the app returns to the foreground. No polling.
- States: loading, error with "Try again", empty per segment ("Brak oczekujących zaproszeń", "Historia jest pusta").

### 3.3 Invitation details (`invitations/[id].tsx`)
- Shows: company name, position, cooperation type, date and time (end omitted for permanent work), rate (PLN/h), venue name, address and city, expiry (pending only).
- **No phone numbers before acceptance.**
- Actions, only for a pending, not expired invitation:
  - **"Akceptuję" / "Accept"** (primary): confirmation dialog "Pracodawca zobaczy Twój numer telefonu." with Confirm and Cancel; then `respond_match(…, true)`.
  - **"Odrzucam" / "Decline"** (ghost): no dialog; `respond_match(…, false)`.
  - Buttons are disabled while a request runs. Both answers are final.
- After accepting: the screen switches to the accepted view (below) and a short success message appears.
- After declining: go back to the home list; the item moves to History.
- **Accepted view**: status "Zaakceptowano", a contact card with the employer's contact name and phone from `get_match_contacts` (one card per member), buttons **"Zadzwoń" / "Call"** (`Linking.openURL('tel:<number>')`) and **"Kopiuj" / "Copy"** (clipboard, then a short confirmation); iteration 7.1 added WhatsApp and SMS. Shift details stay visible.
- **Other final statuses**: a status banner and no actions. `cancelled`: "Pracodawca anulował zapytanie", no contact. `expired`, `withdrawn`, `declined`: matching banners.
- A shift that has already ended still shows the contact while the status is `accepted`.
- States: loading, error with "Try again", not found (`null` result): message and a back button.

### 3.4 Employer side additions (`requests/[id]/index.tsx`)
- On `accepted` invitation rows, replace the caption "Contact details coming soon" with the worker's **first name and phone** (from `list_request_contacts`), plus **"Zadzwoń"** and **"Kopiuj"**.
- Under the "Zaproszenia" heading show **"Zaakceptowało: n z N"** (n accepted, N headcount).
- Reaching the headcount changes nothing: the request stays open and pending invitations stay pending until the employer closes the request. No extra UI ("Zaakceptowało: n z N" is plain text, also when n ≥ N).
- A cancelled request: accepted rows show no contact (the backend returns `[]`).
- Contacts are fetched together with the invitations and refetched on pull-to-refresh and focus.

### 3.5 Data layer
- `features/invitations/schemas.ts`: Zod schemas for the invitation object, the contacts array and the status enum (validate RPC results at runtime).
- `features/invitations/mappers.ts`: pure functions: status to badge and available actions, date range text (reuse the iteration 5 formatter), split into pending and history, count of pending.
- `features/invitations/api.ts`: `listMyInvitations`, `getMyInvitation`, `respondMatch`, `getMatchContacts`.
- `features/invitations/hooks.ts`: `useMyInvitations`, `useInvitation(id)`, `useRespondMatch`, `useMatchContacts(id, enabled)`.
- `features/matching`: add `listRequestContacts` and `useRequestContacts(requestId)`.
- Query keys: `['invitations']`, `['invitation', id]`, `['matchContacts', id]`, `['request', id, 'contacts']`.
- After `respondMatch` (success or any error that changes state): invalidate `['invitations']` and `['invitation', id]`; after accept also `['matchContacts', id]`.
- Wire TanStack Query's `focusManager` to `AppState` (if not done yet) so refetch on foreground works in React Native.
- Phone numbers are never logged, put in analytics, persisted, or kept in the query cache after sign-out (sign-out already clears the cache).
- Add the library `expo-clipboard` via `npx expo install` (needed for "Kopiuj"). Report its version.

## 4. Out of scope

Workers applying to requests or browsing them (`apply_to_request`), cancelling an accepted shift, push notifications (iteration 8), time-limited contacts, chat, WhatsApp or SMS buttons, calendar export, reviews, several managers per company, notes in responses, undoing an answer, "I am interested but later".

## 5. Error mapping

| Code | Message key | Behaviour |
|---|---|---|
| `invitation_expired` | `invitations.errors.expired` | refetch; show expired banner |
| `request_not_open` | `invitations.errors.requestNotOpen` | refetch the details |
| `overlap` | `invitations.errors.overlap` | message, keep the screen |
| `not_pending` | `invitations.errors.notPending` | refetch |
| `company_not_verified` | `invitations.errors.notVerified` | refetch |
| `match_not_found`, `request_not_found` | `invitations.errors.notFound` | go back to the home list |
| `contact_unavailable` | `invitations.errors.contactUnavailable` | refetch the invitation; hide the contact card |
| `invalid_answer` | `common.errors.unknown` | message (a bug) |
| `not_authenticated` or status 401 | sign the user out | login screen |
| network failure | `common.errors.network` | message, keep the screen |
| anything else | `common.errors.unknown` | message |

**As built (2026-12-11):** on `contact_unavailable` the invitation is refetched and the contact card is hidden, but the `invitations.errors.contactUnavailable` message is never displayed. Open gap (review F-10).

## 6. i18n

New namespace: `invitations`. Provide `pl` and `en`; Polish is the reference. Minimum keys:

| Key | PL | EN |
|---|---|---|
| `invitations.title` | Zaproszenia | Invitations |
| `invitations.segment.pending` | Oczekujące | Pending |
| `invitations.segment.history` | Historia | History |
| `invitations.emptyPending` | Brak oczekujących zaproszeń | No pending invitations |
| `invitations.emptyHistory` | Historia jest pusta | History is empty |
| `invitations.expires` | Wygasa: {{date}} | Expires: {{date}} |
| `invitations.accept` | Akceptuję | Accept |
| `invitations.decline` | Odrzucam | Decline |
| `invitations.confirmAccept` | Pracodawca zobaczy Twój numer telefonu. | The employer will see your phone number. |
| `invitations.accepted` | Zaproszenie zaakceptowane | Invitation accepted |
| `invitations.status.pending` | Oczekuje | Pending |
| `invitations.status.accepted` | Zaakceptowano | Accepted |
| `invitations.status.declined` | Odrzucono | Declined |
| `invitations.status.withdrawn` | Wycofano | Withdrawn |
| `invitations.status.expired` | Wygasło | Expired |
| `invitations.status.cancelled` | Pracodawca anulował zapytanie | The employer cancelled the request |
| `invitations.contact.title` | Kontakt do pracodawcy | Employer contact |
| `invitations.contact.call` | Zadzwoń | Call |
| `invitations.contact.copy` | Kopiuj | Copy |
| `invitations.contact.copied` | Skopiowano | Copied |
| `invitations.employer.accepted` | Zaakceptowało: {{count}} z {{total}} | Accepted: {{count}} of {{total}} |

The agent completes the rest (including error messages). The user reviews Polish copy.

## 7. Acceptance criteria

1. A worker sees only invitations sent to them by companies; pending ones sorted by soonest expiry, the rest under History.
2. Details show company, venue, address, position, cooperation, time, rate and expiry, and **no phone number** before acceptance.
3. Accepting asks for confirmation, then shows the accepted view with the employer's name and phone, a working "Call" (opens the dialer) and "Copy" (clipboard).
4. Declining needs no dialog, is final, and moves the item to History.
5. Accepting an expired invitation, an invitation of a started or no-longer-open request, or an overlapping shift is refused with a clear message and the screen shows the real state.
6. Accepting never closes the request: with a headcount of 1, the first acceptance leaves the request "Aktywne", other invited workers can still accept, and the employer sees "Zaakceptowało: 2 z 1".
7. The employer sees the worker's first name and phone on accepted rows, and "Zaakceptowało: n z N".
8. After the employer cancels the request, the worker's invitation shows "cancelled" without contact, and the employer's rows show no contact.
9. A worker cannot open another worker's invitation (not found); an employer cannot open the worker route.
10. Invitations refresh on focus, pull-to-refresh and return from background.
11. The client never writes `matches` directly. Verify in code.
12. Phone numbers are not logged or persisted.
13. All text is available in Polish and English; screens work on a small phone.
14. `npx tsc --noEmit`, `npx expo lint`, `npx jest` and the Maestro flow pass.

## 8. Tests

**Automated (Jest + RNTL):**
- `mappers`: status to badge and actions (each status, including `cancelled`), pending/history split and ordering, pending count, date range text with and without end.
- Schemas: valid and malformed invitation and contact payloads.
- Hooks with a mocked API: accept invalidates invitations, the invitation and contacts; decline does not fetch contacts; error codes that change state trigger a refetch.
- Home section: counts, segments, empty and error states.
- Details: pending shows both actions and no phone; accept shows a confirmation dialog; accepted shows contacts; expired, declined, withdrawn and cancelled show no actions; `null` shows not found.
- Employer details: accepted row shows name and phone; "Zaakceptowało: n z N".
- Error mapping: each row of section 5.

**End-to-end (Maestro):** `.maestro/worker-respond.yaml`: sign in as a worker with a pending invitation (seed with the employer flow from iteration 6), open the invitation, accept, see the employer's phone. `.maestro/employer-sees-contact.yaml`: sign in as the employer, open the request, see the worker's phone. `testID`s: `invitations-segment-pending`, `invitations-segment-history`, `invitation-row-<match id>`, `invitation-accept`, `invitation-decline`, `contact-phone-<id>`, `contact-call-<id>`, `contact-copy-<id>` (`<id>` is the index in the worker view and the match id in the employer view). The confirmation is a native dialog, so it has no test id; the Maestro flow taps it by its text.

**Manual checklist (Expo Go):**
- [ ] Prepare: a verified employer with an open request (headcount 2) and three invited workers (iteration 6).
- [ ] Worker 1: the invitation is under "Oczekujące"; details show no phone.
- [ ] Worker 1 declines: it moves to History; the employer sees "Odrzucono".
- [ ] Worker 2 accepts: the employer's name and phone appear; "Call" opens the dialer; "Copy" copies.
- [ ] Employer refreshes: sees worker 2's phone and "Zaakceptowało: 1 z 2".
- [ ] Worker 3 accepts too: the request stays "Aktywne" and the employer sees both phones ("Zaakceptowało: 2 z 2"); only "Oznacz jako obsadzone" closes it, and then no more answers are possible (`request_not_open`).
- [ ] Invite worker with a short-expiry invitation (set `expires_at` in the past in Studio): accepting shows the expired message.
- [ ] Worker with an overlapping accepted shift: accepting is refused (overlap).
- [ ] Employer cancels the request: the worker's invitation shows the cancelled banner and no contact.
- [ ] Put the app in the background and return: the list refreshes.
- [ ] Airplane mode on "Accept": network message; the invitation stays pending.
- [ ] English and Polish both complete.

## 9. Decisions (2026-12-09)

| Topic | Decision |
|---|---|
| Scope | Invitations only; workers do not browse or apply |
| Worker UI | A section on the worker home with "Pending / History", no tabs; refresh on open, pull-to-refresh and foreground |
| Before accepting | Company, venue, address, position, cooperation, time, rate, expiry; no phone |
| Answers | Accept (with confirmation about sharing the phone) and decline; both final; no cancelling an accepted shift |
| Accept checks | Not expired, request open and not started, company verified, no overlapping accepted shift. No limit by headcount (changed 2026-12-09) |
| Filling | Accepting never fills the request or withdraws other invitations: a match is consent to contact, not a hire, and the employer may talk to more people than the headcount. Only the employer closes a request (changed 2026-12-09) |
| Contacts | The worker sees the employer's contact name and phone; the employer sees the worker's first name and phone; call and copy; no chat |
| Contact lifetime | Visible while the invitation is accepted and the request is not cancelled |

**Known limitations**
- Multi-day casual requests: the overlap check looks at the start date only. A permanent request counts as an instant at its start.
- Expiry is calculated when read; there is no scheduled job.
- Workers are not notified until iteration 8.
- The distance and PostGIS parts of the search are not covered by local tests; verify on a real Supabase.

## 10. Definition of done

All acceptance criteria met, tests green, `docs/specs/CHANGELOG.md` updated, status set to "done", deferred items listed.

---

## Appendix A. Preparing test data (Supabase Studio SQL editor)

Spec 06 appendix A (simulating responses) is no longer needed for accepting and declining, but is still handy for forcing states:

```sql
-- make an invitation expired
update public.matches set expires_at = now() - interval '1 hour' where id = '<match id>';

-- list invitations of a worker
select m.id, m.status, m.expires_at, r.starts_at
from public.matches m join public.requests r on r.id = m.request_id
where m.worker_id = '<worker id>' order by m.created_at desc;
```

### Undo an automatic fill (data created before `20261209120000_respond_match_no_autofill.sql`)

The old `respond_match` set the request to `filled` and withdrew the other pending invitations in the same
transaction, so those invitations have the same `responded_at` as the accepted match. Reopen such a request:

```sql
-- 1. the request: open again (its start must still be in the future)
update public.requests set status = 'open' where id = '<request id>' and status = 'filled';

-- 2. the invitations withdrawn by the automatic fill (not the ones the employer withdrew by hand):
--    pending again, valid for another 24 hours or until the start, whichever is earlier
update public.matches m
set status = 'pending', responded_at = null,
    expires_at = least(now() + interval '24 hours', r.starts_at)
from public.requests r
where r.id = m.request_id and m.request_id = '<request id>' and m.status = 'withdrawn'
  and m.responded_at in (select responded_at from public.matches
                         where request_id = '<request id>' and status = 'accepted');

-- check
select m.id, p.first_name, m.status, m.expires_at
from public.matches m join public.profiles p on p.id = m.worker_id
where m.request_id = '<request id>' order by m.created_at;
```
