# 03. Worker profile and availability

> Changed by [iteration 11](11-my-shifts-and-tabs.md): bottom tabs replace "No bottom tabs": the worker home is split into the Start and Profil tabs.

Status: **implemented, awaiting manual verification** (2026-12-09). Automated checks pass (tsc, lint, Jest: 112 tests). Not yet done: the manual checklist in Expo Go and the Maestro runs (criteria 1-9, 12 on a device; 13 for Maestro). Fixed 2026-12-10 (review F-25): a failed background refresh no longer discards what is typed on the edit screen.
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, `01-foundation-auth.md`, `02-onboarding-role-consents.md`.

## 1. Goal

A user who chose the **worker** role fills in a short profile (about 2-3 minutes) and becomes findable by verified employers. Afterwards the worker can see the profile, change anything, hide it, and confirm that they are still available.

Employers are not affected in this iteration: after onboarding they keep the placeholder home until iteration 4.

## 2. Backend prerequisites (not part of this iteration)

Apply, in this order, after the earlier migrations:
1. `supabase/migrations/20261209060000_profile_role_and_onboarding.sql` (iteration 2).
2. `supabase/migrations/20261209070000_worker_profile.sql`. It:
   - adds the table `cities` (seeded with **Kraków**) and `worker_profiles.city_id`,
   - **removes the client's direct write access** to `worker_profiles`, `worker_positions`, `worker_weekly_availability` and `private_contacts`. The only exception is the column `worker_profiles.is_visible`, which the client may update,
   - adds three RPC functions: `save_worker_profile`, `confirm_availability`, `get_my_worker_profile`.

Then regenerate `types/database.ts`. If the functions or the `cities` table are missing from the types, stop and tell the user.

### RPC contract

**`save_worker_profile`** creates or replaces the whole profile in one transaction. Parameters:

| Parameter | Type | Meaning |
|---|---|---|
| `p_city_id` | smallint | id from `cities` |
| `p_max_distance_km` | smallint | 1-200 (the app offers 5, 10, 15, 25, 50) |
| `p_rate_min` | numeric or null | minimum rate per hour, PLN, 0-9999 |
| `p_status` | `now`, `from_date`, `side_jobs`, `unavailable` | availability status |
| `p_available_from` | date or null | required when status is `from_date`; ignored otherwise |
| `p_positions` | jsonb | `[{"position_id": 1, "experience_months": 24}]`, at least one, no duplicates |
| `p_weekdays` | smallint[] | 1 = Monday ... 7 = Sunday; at least one when status is `side_jobs` |
| `p_bio` | text or null | up to 500 characters |
| `p_phone` | text | E.164, for example `+48500100200` |

It also sets `availability_confirmed_at` to now. `is_visible` is `true` after the first save and unchanged on later saves.

**`confirm_availability()`** sets `availability_confirmed_at` to now.

**`get_my_worker_profile()`** returns `null` (no profile yet) or an object:

```json
{
  "city_id": 1, "city": "Kraków", "max_distance_km": 15, "rate_min": 35.00,
  "status": "side_jobs", "available_from": null, "is_visible": true, "bio": "...",
  "availability_confirmed_at": "2026-12-09T06:37:38+01:00", "phone": "+48500100200",
  "positions": [{"position_id": 1, "experience_months": 24}],
  "weekdays": [5, 6]
}
```

**Error codes** (the exception message is exactly one of these):
`not_authenticated`, `not_a_worker`, `invalid_city`, `invalid_distance`, `invalid_status`, `date_required`, `invalid_rate`, `bio_too_long`, `invalid_phone`, `invalid_weekdays`, `weekdays_required`, `invalid_positions`, `no_worker_profile`.

## 3. Scope

### 3.1 Libraries (check compatibility with the installed SDK first, report problems)
- `@react-native-community/datetimepicker` (install with `npx expo install`) for the "available from" date.
- `libphonenumber-js` for phone validation and normalisation to E.164.

### 3.2 Routing

New state in the route decision. Extend `resolveArea` (iteration 2) and its tests:

| State | Condition | Allowed area |
|---|---|---|
| Signed out | no session | `(auth)` |
| Onboarding | session, `profiles.role` is `null` | `(onboarding)` |
| Worker setup | role `worker` and `get_my_worker_profile()` returns `null` | `(worker-setup)` |
| Signed in | role `employer`, or role `worker` with a profile | `(app)` |

- The worker profile is loaded only when the role is `worker`. While it loads, show the neutral loading view. If the query fails, show the error view with "Try again" and "Sign out".

```
app/
  (worker-setup)/
    _layout.tsx        FormProvider holding the whole form; step indicator; "Sign out"
    positions.tsx      step 1 of 4
    area.tsx           step 2 of 4
    availability.tsx   step 3 of 4
    contact.tsx        step 4 of 4
  (app)/
    index.tsx          worker: profile summary; employer: placeholder (unchanged)
    profile/edit.tsx   worker only
```

### 3.3 Wizard (first-time setup)

One React Hook Form instance lives in the wizard layout, so going back keeps all answers. **Nothing is saved until the last step.** Back button on every step except the first. "Sign out" stays available.

**Step 1: positions and experience** (`positions.tsx`)
- Load positions from the database (only positions whose industry is active). Show them as selectable chips. Labels use i18n keys `positions.<slug>` (`waiter`, `cook`, `barman`, `kitchen_help`), with the database name as fallback.
- At least one position. For each selected position the user must choose **one experience range**:

| Range key | PL label | EN label | Saved as `experience_months` |
|---|---|---|---|
| `lt6m` | Poniżej 6 mies. | Under 6 months | 0 |
| `6to12m` | 6-12 mies. | 6-12 months | 6 |
| `1to2y` | 1-2 lata | 1-2 years | 12 |
| `2to5y` | 2-5 lat | 2-5 years | 24 |
| `5yplus` | Ponad 5 lat | Over 5 years | 60 |

**Step 2: area** (`area.tsx`)
- **City:** single choice from the `cities` table (today only Kraków). It is preselected when there is just one city, but still shown.
- **Maximum distance:** chips 5, 10, 15, 25, 50 km; default **15**.
- **Minimum rate per hour (optional):** numeric, PLN, comma or dot accepted, 0-9999, at most two decimals. Empty means "not specified".

**Step 3: availability** (`availability.tsx`)
- Four selectable cards (the same `SelectableCard` as in iteration 2):

| Status | PL | EN | Extra input |
|---|---|---|---|
| `now` | Dostępny teraz | Available now | none |
| `from_date` | Dostępny wkrótce | Available soon | date picker, required, from today to one year ahead |
| `side_jobs` | Dorywczo | Side jobs | weekday chips Pn-Nd, at least one |
| `unavailable` | Niedostępny | Unavailable | none; short note that the profile is not shown to employers |

- Weekday chips are labelled Pn Wt Śr Cz Pt So Nd (PL) and Mon Tue Wed Thu Fri Sat Sun (EN) and map to 1-7.
- The weekday selection is kept in the form when the user switches the status away and back, but it is sent to the backend as selected.

**Step 4: contact and about you** (`contact.tsx`)
- **Phone (required):** international format. The field starts with `+48`. Validate with `libphonenumber-js` and send the normalised E.164 value. No SMS verification. Helper text: the number is shown to an employer only after you accept their invitation.
- **Short description (optional):** multiline, up to 500 characters, with a visible counter.
- "Finish" calls `save_worker_profile`. While the request runs the button is disabled (no double submit).
- On success: invalidate the worker profile query. The route guard then moves the user to `(app)`. Do not navigate by hand.

### 3.4 Worker home (`(app)/index.tsx`, worker only)
- Keeps the greeting and the role label from earlier iterations.
- Later iterations added to this screen: the settings button in the header (08), the invitations section above the summary card (07) and the profile photo with an edit badge at the top of the card (09).
- **Profile summary card:** city, positions with experience labels, availability status (with a colour dot: green `now`, blue `from_date`, amber `side_jobs`, grey `unavailable`) and its details (date or weekdays), minimum rate or "not specified", maximum distance, short description if present. The phone number is not shown on the card.
- **Visibility switch** "Widoczny dla firm" / "Visible to employers". It updates `worker_profiles.is_visible` for the current user directly (the only direct write allowed) with an optimistic update that rolls back on error. Helper text explains that hiding keeps all data.
- **"Potwierdź dostępność" / "Confirm availability" button** calls `confirm_availability`. Under it: "Ostatnio potwierdzono: <date>" / "Last confirmed: <date>" (localised date and time). Hide the button when the status is `unavailable`.
- **"Edytuj profil" / "Edit profile"** opens the edit screen.
- "Sign out" stays available.
- Employers still see the placeholder home from iteration 2.

### 3.5 Edit screen (`profile/edit.tsx`)
- Single scrolling form with the same four sections and the same validation, prefilled from `get_my_worker_profile()`.
- "Save" calls `save_worker_profile` with the full form (this also refreshes the confirmation time), then returns to home with the data refreshed.
- Mapping when reading: an `experience_months` value is shown as the range with that exact lower bound, or the largest bound not above the value.

### 3.6 Data layer
- `features/worker/schemas.ts`: Zod schema for the whole form and the response of `get_my_worker_profile` (validate the RPC result at runtime).
- `features/worker/api.ts`: `getMyWorkerProfile`, `saveWorkerProfile` (maps form values to the RPC parameters), `confirmAvailability`, `setVisibility`.
- `features/worker/hooks.ts`: `useMyWorkerProfile`, `useSaveWorkerProfile`, `useConfirmAvailability`, `useSetVisibility`. Query key `['workerProfile']`, invalidated after every mutation.
- `features/catalog/api.ts` and `hooks.ts`: `useCities`, `usePositions` (long `staleTime`).
- `features/worker/mappers.ts`: pure functions for the experience range mapping both ways, phone normalisation, and form to RPC parameters. These are unit tested.
- Sign-out clears these caches (already handled by clearing the whole query cache).

### 3.7 UI primitives to add (`components/ui/`)
- `Chip` (single or multi select, selected state, accessibility role `checkbox` or `radio`).
- `Switch` (themed wrapper of the native switch).
- `DateField` (opens the picker, shows the chosen date, error text).
- Extend `TextField` with `multiline` and a character counter.
- Reuse `SelectableCard`, `StepIndicator` (now "n / 4"), `Button`, `Screen`.

## 4. Out of scope

Profile photo, languages, driving licence, other qualifications, GPS location or address search (a city centre is the worker's point), cities other than Kraków, other industries, SMS verification of the phone, reminders or push notifications about stale availability, any staleness warning in the UI, calendar view, employer phone number (later, with company setup), bottom tabs (added when the offers inbox exists), browsing employers' requests, deleting the profile or the account.

## 5. Error mapping

| Code | Message key | Where shown |
|---|---|---|
| `invalid_phone` | `worker.errors.invalidPhone` | phone field |
| `weekdays_required` | `worker.errors.weekdaysRequired` | availability step |
| `date_required` | `worker.errors.dateRequired` | availability step |
| `invalid_positions` | `worker.errors.invalidPositions` | positions step |
| `invalid_city`, `invalid_distance`, `invalid_rate`, `invalid_weekdays`, `invalid_status`, `bio_too_long` | `worker.errors.generic` (these should be blocked by client validation first; log the code in development) | form error banner |
| `not_a_worker` | `worker.errors.notWorker` | error view |
| `not_authenticated` or status 401 | sign the user out | login screen |
| network failure | `common.errors.network` | form error banner |
| anything else | `common.errors.unknown` | form error banner |

When a server error maps to a field, the app shows the user the step or field that contains it.

**As built (2026-12-11):** `not_a_worker` is shown as a banner on the form, not as an error view. Open gap (review F-09).

## 6. i18n

New namespaces: `worker`, `positions`. Provide `pl` and `en`; Polish is the reference. Minimum keys:

| Key | PL | EN |
|---|---|---|
| `worker.setup.positions.title` | Czym się zajmujesz? | What do you do? |
| `worker.setup.positions.experience` | Doświadczenie | Experience |
| `worker.setup.area.title` | Gdzie możesz pracować? | Where can you work? |
| `worker.setup.area.city` | Miasto | City |
| `worker.setup.area.distance` | Maksymalna odległość | Maximum distance |
| `worker.setup.area.rate` | Minimalna stawka (zł/h), opcjonalnie | Minimum rate (PLN/h), optional |
| `worker.setup.availability.title` | Kiedy możesz pracować? | When can you work? |
| `worker.setup.availability.from` | Od kiedy | Available from |
| `worker.setup.availability.days` | W jakie dni | On which days |
| `worker.setup.contact.title` | Jak się z Tobą skontaktować? | How can they reach you? |
| `worker.setup.contact.phone` | Numer telefonu | Phone number |
| `worker.setup.contact.phoneHelp` | Firma zobaczy numer dopiero po zaakceptowaniu przez Ciebie zaproszenia | An employer sees the number only after you accept their invitation |
| `worker.setup.contact.bio` | Kilka słów o sobie (opcjonalnie) | A few words about you (optional) |
| `worker.setup.finish` | Zakończ | Finish |
| `worker.home.visible` | Widoczny dla firm | Visible to employers |
| `worker.home.confirm` | Potwierdź dostępność | Confirm availability |
| `worker.home.lastConfirmed` | Ostatnio potwierdzono: {{date}} | Last confirmed: {{date}} |
| `worker.home.edit` | Edytuj profil | Edit profile |
| `worker.home.rateNone` | Stawka do ustalenia | Rate not specified |
| `positions.waiter` | Kelner | Waiter |
| `positions.cook` | Kucharz | Cook |
| `positions.barman` | Barman | Bartender |
| `positions.kitchen_help` | Pomoc kuchenna | Kitchen help |

The agent completes the rest (including validation messages). The user reviews Polish copy.

## 7. Acceptance criteria

1. A worker who just finished onboarding is sent to step 1 of the wizard and cannot reach `(app)` before saving. An employer is never sent to the wizard.
2. Each step blocks "Next" until its required inputs are valid; errors appear inline in the current language.
3. Going back and forward keeps all entered values; nothing is saved before "Finish".
4. After "Finish": worker home shows the summary, and the database has one `worker_profiles` row (`is_visible = true`, `city` and `city_id` set), the chosen `worker_positions` with the mapped months, `worker_weekly_availability` rows only as selected, and `private_contacts.phone` in E.164.
5. Killing the app in the middle of the wizard returns the user to step 1 (nothing saved); after finishing, the user stays on home.
6. `from_date` requires a date from today to one year ahead; `side_jobs` requires at least one weekday; the phone must be valid; the description is limited to 500 characters.
7. The visibility switch changes `is_visible`, shows the new state immediately, and reverts with a message if the request fails.
8. "Confirm availability" updates `availability_confirmed_at` and the displayed date; it is hidden for status `unavailable`.
9. Editing and saving changes the data, replaces removed positions, keeps `is_visible` unchanged, and refreshes the confirmation time.
10. The client never writes worker tables directly except `worker_profiles.is_visible`. Verify in code.
11. Phone numbers are never shown on the worker's own summary card or in logs.
12. All text is available in Polish and English; the layout works on a small phone with the keyboard open.
13. `npx tsc --noEmit`, `npx expo lint`, `npx jest` and the Maestro flow pass.

## 8. Tests

**Automated (Jest + RNTL):**
- `mappers`: experience months to range and back (including values that are not an exact bound), form to RPC parameters, phone normalisation (valid Polish, valid foreign, invalid).
- Zod schema: each rule in acceptance criterion 6, positions without experience, empty positions.
- `resolveArea`: add cases for worker without profile, worker with profile, employer.
- Wizard: "Next" disabled until valid; side_jobs shows weekday chips; from_date shows the date field; values kept after going back.
- Error mapping: each row of section 5.

**End-to-end (Maestro):** `.maestro/worker-setup.yaml`: register, choose worker, accept consents, complete all four steps, see the summary. Add `testID`s: `position-chip-<slug>`, `experience-<key>`, `wizard-next`, `city-<id>`, `distance-<km>`, `rate-input`, `status-<key>`, `weekday-<n>`, `date-field`, `phone-input`, `bio-input`, `wizard-finish`, `worker-summary`, `visibility-switch`, `confirm-availability`, `edit-profile`.

**Manual checklist (Expo Go):**
- [ ] Complete the wizard with a position, city, status `now` and a phone number.
- [ ] Repeat with `from_date` and `side_jobs`, checking that the validation works.
- [ ] Kill the app on step 3: returns to step 1.
- [ ] Turn visibility off and on; kill and reopen: the state persists.
- [ ] Confirm availability: the time changes.
- [ ] Edit: remove one position, change status, save, reopen.
- [ ] Airplane mode on "Finish" shows the network message.
- [ ] A foreign number (for example `+14155550100`) is accepted; `500100200` without the prefix is rejected.
- [ ] In Supabase Studio check `worker_profiles`, `worker_positions`, `worker_weekly_availability` and `private_contacts`.
- [ ] English and Polish both complete.

## 9. Decisions (2026-12-09)

| Topic | Decision |
|---|---|
| Location | Pick a city from a list (Kraków only for now); the city centre is the worker's point |
| Experience | Five ranges, saved as the lower bound in months |
| Availability | Four statuses with date picker and weekday selector in this iteration |
| Phone | International format, E.164, required, no SMS verification |
| Optional text | Short description (up to 500 characters); no photo, languages or licence |
| Distance | 5, 10, 15, 25, 50 km; default 15 |
| Visibility | Visible right after the wizard, with the chosen status |
| Navigation | No bottom tabs yet; worker home shows a summary |
| Writes | Worker data is written only through `save_worker_profile` (and the visibility switch) |

## 10. Definition of done

All acceptance criteria met, tests green, `docs/specs/CHANGELOG.md` updated, status set to "done", deferred items listed.
