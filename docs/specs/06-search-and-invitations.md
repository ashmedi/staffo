# 06. Find workers and send invitations

Status: **implemented, awaiting manual verification** (2026-12-09). Automated checks pass (tsc, lint, Jest). Not yet done: the manual checklist in Expo Go (needs a verified employer with an open request and three worker accounts) and the Maestro run (`employer-invite.yaml`, see `.maestro/README.md`). Fixed 2026-12-10 (review F-05, F-06): "request not found" on invite or dismiss returns to the requests list; a failed refresh keeps the list.
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, and specs `01` to `05`.

## 1. Goal

A verified employer opens one of their open requests, sees the workers who match it, and **invites** the ones they want or **dismisses** the ones they do not. On the request details they see the status of every invitation and can withdraw a pending one.

Workers cannot respond yet (iteration 7), and showing phone numbers after acceptance is also iteration 7. Until then, responses are simulated in the database (see appendix A).

## 2. Backend prerequisites (not part of this iteration)

Apply `supabase/migrations/20261209100000_search_and_invitations.sql` after the earlier migrations. It:
- **replaces `search_workers`** with a version that returns richer data and excludes more cases,
- **hardens `invite_worker`**,
- adds `dismiss_worker`, `withdraw_invitation` and `list_request_invitations`,
- removes the client's direct write access to `request_dismissals`.

Then regenerate `types/database.ts`. If the functions are missing from the types, stop and tell the user.

### RPC contract

All functions require a member of the request's company. `search_workers` and `invite_worker` also require that the company is **verified** and the request is **open and has not started**. `dismiss_worker`, `withdraw_invitation` and `list_request_invitations` check membership only.

**`search_workers(p_request)`** returns a JSON array of at most 50 workers, freshest availability confirmation first, then most experience. A worker is returned only if all of this is true:
- visible, and status is not `unavailable`;
- has the requested position with at least the requested experience;
- `from_date`: available on or before the start date; `side_jobs`: the start weekday is among their weekdays;
- minimum rate is empty or not above the request's rate;
- the venue is within the worker's range (city level for now);
- not dismissed for this request and not already in contact with it (invited or applied);
- has no **accepted** shift that overlaps this request (a request without an end counts as an instant at its start).

Item shape:

```json
{
  "worker_id": "uuid", "first_name": "Michał", "experience_months": 24,
  "status": "side_jobs", "available_from": null, "weekdays": [5, 6],
  "rate_min": 30.00, "bio": "...", "confirmed_at": "2026-12-08T10:00:00+01:00", "city": "Kraków"
}
```

The search does not return phone numbers, surnames, or a distance.

**`invite_worker(p_request, p_worker)`** creates a pending invitation and returns its id (`match_id`). The worker must be one the search would return. At most **30 invitations per request** (counting withdrawn and declined). The invitation expires after 24 hours or at the request's start, whichever is earlier.

**`dismiss_worker(p_request, p_worker)`** hides the worker from this request's search. There is no undo.

**`withdraw_invitation(p_match)`** withdraws a pending, not yet expired invitation that the company sent.

**`list_request_invitations(p_request)`** returns a JSON array, newest first:

```json
{
  "match_id": "uuid", "worker_id": "uuid", "first_name": "Michał",
  "initiated_by": "company", "status": "pending",
  "expires_at": "...", "created_at": "...", "responded_at": null
}
```

`status` is the effective status: `pending`, `accepted`, `declined`, `withdrawn` or `expired` (a pending invitation past `expires_at`).

**Error codes** (the exception message is exactly one of these): `not_authenticated`, `request_not_found`, `company_not_verified`, `not_open`, `worker_not_available`, `already_invited`, `invitation_limit`, `match_not_found`, `not_pending`.

## 3. Scope

### 3.1 Routing

Move the request details from `requests/[id].tsx` to `requests/[id]/index.tsx` and add the search screen next to it. Employer-only protection works as in iteration 5.

```
app/(app)/requests/
  new.tsx
  [id]/
    index.tsx        request details (iteration 5) + invitations section
    workers.tsx      matching workers
```

### 3.2 Matching workers screen (`requests/[id]/workers.tsx`)
- Header line summarising the request: position, date and time range, rate.
- A scrollable list of **worker cards**. Pull-to-refresh refetches.
- **Card content:**
  - first name;
  - experience in the requested position, as the range label from iteration 3 (for example "1-2 lata");
  - availability status with its colour dot and detail: "Dostępny teraz", "Od <date>" (for `from_date`), or the weekdays (for `side_jobs`, for example "Pt, So");
  - the worker's minimum rate ("od 30 zł/h") or "Stawka do ustalenia" when empty;
  - the short description (at most three lines, with "Więcej" to expand);
  - "Ostatnio potwierdzono: <date>".
- **Not on the card:** distance, phone number, any match percentage.
- **Actions on each card:**
  - **"Zaproś" / "Invite"** (primary) calls `invite_worker`. No confirmation dialog. On success the card leaves the list and a short message confirms ("Zaproszenie wysłane: <name>"); the invitation appears in the details.
  - **"Odrzuć" / "Dismiss"** (ghost) calls `dismiss_worker`. The card leaves the list immediately (optimistic); if the request fails it comes back with an error message. No undo and no confirmation.
  - Both buttons on a card are disabled while one of them runs.
- If the list contains exactly 50 workers, show a note: "Pokazujemy 50 najlepiej dopasowanych" / "Showing the 50 best matches".
- **States:** loading; error with "Try again"; empty: "Brak pasujących pracowników" with a hint (lower the experience requirement or the rate, or check again later); request no longer open (`not_open`): message and a button back to the details.

### 3.3 Request details additions (`requests/[id]/index.tsx`)
- **"Znajdź pracowników" / "Find workers"** is now **enabled** when the status is `open`, and opens the matching workers screen. For other statuses it stays disabled (no "coming soon" caption any more).
- New section **"Zaproszenia" / "Invitations"** (visible for all statuses), from `list_request_invitations`. One row per invitation:
  - first name;
  - status badge: `pending` "Oczekuje" (with "Wygasa: <date and time>"), `accepted` "Zaakceptowano", `declined` "Odrzucono", `withdrawn` "Wycofano", `expired` "Wygasło";
  - for a **pending** invitation sent by the company: a **"Wycofaj" / "Withdraw"** button with a confirmation dialog, calling `withdraw_invitation`;
  - for `accepted`: the worker's contact (iteration 7 replaced the original "Contact details coming soon" caption).
  - Each row also shows the worker's photo or initial (iteration 9).
  - Rows with `initiated_by` other than `company` show the same badge and no actions (they appear in a later iteration).
- Empty state: "Nie wysłano jeszcze zaproszeń".
- The invitations refetch on pull-to-refresh and when the screen regains focus. No polling.

### 3.4 Data layer
- `features/matching/schemas.ts`: Zod schemas for the search items and the invitations (validate RPC results at runtime).
- `features/matching/mappers.ts`: pure functions: availability text (status plus detail), experience label from months (reuse the iteration 3 mapper), rate text, invitation status to badge and available actions.
- `features/matching/api.ts`: `searchWorkers`, `inviteWorker`, `dismissWorker`, `withdrawInvitation`, `listRequestInvitations`.
- `features/matching/hooks.ts`: `useSearchWorkers(requestId)`, `useRequestInvitations(requestId)`, `useInviteWorker`, `useDismissWorker`, `useWithdrawInvitation`.
- Query keys `['request', id, 'workers']` and `['request', id, 'invitations']`. After a successful invite: remove the worker from the workers cache and invalidate the invitations. After dismiss: optimistic removal with rollback. After withdraw: invalidate the invitations.
- Sign-out clears the cache (already handled).

### 3.5 UI primitives
Reuse the existing ones. Add:
- `WorkerCard` (the content and actions above; it lives in `features/matching/components/`, and shows the photo since iteration 9).
- `Toast` (or the simplest accessible message component) for the short confirmations.
- `ExpandableText` (three lines, "Więcej").

## 4. Out of scope

Swipe gestures, "Save for later" and saved workers, undo for dismissals, filters or sorting controls beyond the request, a match percentage, distance, pagination, worker photos (added later, iteration 9), contact details of workers (iteration 7), worker responses and the worker's inbox (iteration 7), push notifications (iteration 8), the worker applying to a request, editing invitations, messages inside invitations, invitation limits tied to a subscription.

## 5. Error mapping

| Code | Message key | Behaviour |
|---|---|---|
| `worker_not_available` | `matching.errors.workerNotAvailable` | refetch the list |
| `already_invited` | `matching.errors.alreadyInvited` | refetch the list and the invitations |
| `invitation_limit` | `matching.errors.invitationLimit` | message, keep the list |
| `not_open` | `matching.errors.notOpen` | show the "no longer open" view or refetch the details |
| `not_pending` | `matching.errors.notPending` | refetch the invitations |
| `request_not_found`, `match_not_found` | `matching.errors.notFound` | go back to the requests list |
| `company_not_verified` | `matching.errors.notVerified` (refetch the company; the route guard handles navigation) | |
| `not_authenticated` or status 401 | sign the user out | login screen |
| network failure | `common.errors.network` | message, keep the screen |
| anything else | `common.errors.unknown` | message |

## 6. i18n

New namespace: `matching`. Provide `pl` and `en`; Polish is the reference. Minimum keys:

| Key | PL | EN |
|---|---|---|
| `matching.workers.title` | Pasujący pracownicy | Matching workers |
| `matching.workers.invite` | Zaproś | Invite |
| `matching.workers.dismiss` | Odrzuć | Dismiss |
| `matching.workers.invited` | Zaproszenie wysłane: {{name}} | Invitation sent: {{name}} |
| `matching.workers.empty` | Brak pasujących pracowników | No matching workers |
| `matching.workers.emptyHint` | Obniż wymagane doświadczenie lub stawkę albo sprawdź ponownie później. | Lower the required experience or the rate, or check again later. |
| `matching.workers.limitNote` | Pokazujemy 50 najlepiej dopasowanych | Showing the 50 best matches |
| `matching.card.experience` | Doświadczenie: {{range}} | Experience: {{range}} |
| `matching.card.availableNow` | Dostępny teraz | Available now |
| `matching.card.availableFrom` | Od {{date}} | From {{date}} |
| `matching.card.onDays` | {{days}} | {{days}} |
| `matching.card.rateFrom` | od {{rate}} zł/h | from {{rate}} PLN/h |
| `matching.card.rateNone` | Stawka do ustalenia | Rate not specified |
| `matching.card.confirmed` | Ostatnio potwierdzono: {{date}} | Last confirmed: {{date}} |
| `matching.card.more` | Więcej | More |
| `matching.invitations.title` | Zaproszenia | Invitations |
| `matching.invitations.empty` | Nie wysłano jeszcze zaproszeń | No invitations sent yet |
| `matching.invitations.status.pending` | Oczekuje | Pending |
| `matching.invitations.status.accepted` | Zaakceptowano | Accepted |
| `matching.invitations.status.declined` | Odrzucono | Declined |
| `matching.invitations.status.withdrawn` | Wycofano | Withdrawn |
| `matching.invitations.status.expired` | Wygasło | Expired |
| `matching.invitations.expires` | Wygasa: {{date}} | Expires: {{date}} |
| `matching.invitations.withdraw` | Wycofaj | Withdraw |
| `matching.invitations.confirmWithdraw` | Wycofać zaproszenie? | Withdraw this invitation? |

The agent completes the rest (including error messages). The user reviews Polish copy.

## 7. Acceptance criteria

1. "Find workers" is enabled for an open request and disabled for other statuses; the screen lists only workers matching the request, in the order given in section 2.
2. Each card shows the fields from section 3.2 and no distance, phone number or percentage.
3. "Invite" removes the card, confirms with a message, and the worker appears under "Invitations" with status "Oczekuje" and an expiry time (24 hours, or the request's start if sooner).
4. "Dismiss" removes the card at once; the worker does not return on refresh. A failed request restores the card with a message.
5. A worker who was invited, dismissed, or has an overlapping accepted shift never appears in the list.
6. A pending invitation can be withdrawn after confirmation and then shows "Wycofano"; expired invitations show "Wygasło" and have no actions.
7. When the database changes an invitation to accepted or declined (appendix A), pull-to-refresh on the details shows the new status.
8. A request that is no longer open (cancelled, filled, expired) shows the "no longer open" state on the workers screen, and "Find workers" is disabled on its details.
9. The 31st invitation for one request is refused with a clear message.
10. Phone numbers appear nowhere in this iteration's screens or logs.
11. The client never writes `matches` or `request_dismissals` directly. Verify in code.
12. All text is available in Polish and English; cards and lists work on a small phone.
13. `npx tsc --noEmit`, `npx expo lint`, `npx jest` and the Maestro flow pass.

## 8. Tests

**Automated (Jest + RNTL):**
- `mappers`: availability text for each status (including weekday list and date), experience label from months (exact and in-between values), rate text with and without a minimum, invitation status to badge and actions (including `initiated_by` other than `company`).
- Schemas: valid and malformed search and invitation payloads.
- Hooks with a mocked API: invite removes the worker from the cache and invalidates the invitations; dismiss rolls back on error; withdraw invalidates the invitations.
- `WorkerCard`: content, disabled buttons while a request runs, expandable description.
- Workers screen: loading, empty, error, `not_open` and the 50-results note.
- Details: invitations section, "Wycofaj" only for pending company invitations, "Find workers" enabled only for open requests.
- Error mapping: each row of section 5.

**End-to-end (Maestro):** `.maestro/employer-invite.yaml`: sign in as a verified test employer with an open request and at least two matching workers (see `.maestro/README.md` for seeding, using worker accounts created through the app), open the request, tap "Find workers", invite the first worker, dismiss the second, go back, see one pending invitation. `testID`s: `request-find`, `worker-card-<id>`, `worker-invite-<id>`, `worker-dismiss-<id>`, `invitation-row-<match id>`, `invitation-withdraw-<match id>`, `workers-empty`.

**Manual checklist (Expo Go):**
- [ ] Prepare: a verified employer with an open request, and three worker accounts created through the app (wizard completed), one of which does **not** fit (for example a different position).
- [ ] The list shows only the two matching workers; the order follows the confirmation date, then experience.
- [ ] Invite one: the card leaves and the invitation appears in the details.
- [ ] Dismiss the other: it does not return after pull-to-refresh or reopening the screen.
- [ ] Withdraw the pending invitation: status "Wycofano".
- [ ] Hide a worker's profile (visibility switch) and change their status to `unavailable`: they disappear from a new search.
- [ ] In Studio simulate a response (appendix A): pull-to-refresh shows "Zaakceptowano" or "Odrzucono".
- [ ] Cancel the request, then open its workers screen via a stale screen or back navigation: the "no longer open" state.
- [ ] Airplane mode on "Invite" shows the network message and keeps the card.
- [ ] English and Polish both complete.

## 9. Decisions (2026-12-09)

| Topic | Decision |
|---|---|
| Interaction | A list of cards with "Invite" and "Dismiss" buttons; no swiping; no "Save for later" |
| Card content | First name, experience range, availability with detail, minimum rate, short description, last confirmation date; no distance, phone or percentage |
| Ordering and limits | Freshest confirmation first, then most experience; up to 50 results; no stale-profile cut-off; no extra filters |
| Invitations | Expire after 24 hours or at the request's start; several at once, even above the headcount; at most 30 per request; pending ones can be withdrawn |
| Responses | This iteration shows statuses only; responses and contacts are iteration 7 |
| Overlaps | Workers with an accepted overlapping shift are skipped |
| Multi-day requests | Unchanged: availability is checked on the start date only |
| Distance | Hidden, because every worker in a city has the same point |

**Known limitations**
- Worker locations are city centres, so matching is by city. Address or GPS-based matching comes later.
- A request without an end (permanent work) counts as an instant at its start in the overlap check, so a worker who accepted a permanent job is not excluded from other shifts.
- Workers are not notified and cannot see invitations until iterations 7 and 8.
- Expiry of invitations is calculated when read; there is no scheduled job.

## 10. Definition of done

All acceptance criteria met, tests green, `docs/specs/CHANGELOG.md` updated, status set to "done", deferred items listed.

---

## Appendix A. Simulating worker responses (Supabase Studio SQL editor)

Until iteration 7, change an invitation by hand:

```sql
-- list the pending invitations
select m.id, p.first_name, m.status, m.expires_at
from public.matches m join public.profiles p on p.id = m.worker_id
where m.status = 'pending' order by m.created_at desc;

-- the worker accepts
update public.matches set status = 'accepted', responded_at = now() where id = '<match id>';

-- or declines
update public.matches set status = 'declined', responded_at = now() where id = '<match id>';
```
