# 04. Employer company, venue and verification

> Changed by [iteration 11](11-my-shifts-and-tabs.md): the employer home is split into the Start, Zapytania and Firma tabs; the company is on Firma.

Status: **implemented, awaiting manual verification** (2026-12-09). Automated checks pass (tsc, lint, Jest: 162 tests). Not yet done: the manual checklist in Expo Go (including the verification step in Studio) and the Maestro run. The placeholder `SUPPORT_EMAIL` (`lib/config.ts`) must be replaced. Changed 2026-12-10 (review Q-04): company managers can view and edit the company (migration `20261210010000_company_manager_access.sql`, applied). Fixed 2026-12-10 (review F-25): a failed background refresh no longer discards what is typed on the edit screen.
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, and specs `01` to `03`.

## 1. Goal

A user who chose the **employer** role registers their company and first venue and leaves a contact phone number. The company then waits in an "awaiting verification" state until an administrator verifies it manually in Supabase. Once verified, the employer reaches the real employer home. Creating requests and searching workers come in iterations 5 and 6.

## 2. Backend prerequisites (not part of this iteration)

Apply `supabase/migrations/20261209080000_employer_company.sql` after the earlier migrations (`...060000` role, `...070000` worker profile), and later `20261210010000_company_manager_access.sql` (managers can view and edit the company). The first one:
- adds `locations.city_id` and `locations.created_at`,
- **removes the client's direct write access** to `companies`, `company_members` and `locations`,
- **drops the old function `create_company`** (replaced by `register_company`),
- adds the checksum helper `private.is_valid_nip`,
- adds three RPC functions: `register_company`, `update_my_company`, `get_my_company`.

Then regenerate `types/database.ts`. If the functions are missing from the types, stop and tell the user.

### RPC contract

**`register_company`** creates, in one transaction: the company (industry fixed to gastronomy, `verified_at` empty), the caller as `owner`, the first venue (point = centre of the chosen city), and the caller's phone number. Allowed only for users with role `employer` who have no company yet. Returns the new company id.

| Parameter | Type | Rule |
|---|---|---|
| `p_name` | text | 2-100 characters after trimming |
| `p_tax_id` | text | NIP: exactly 10 digits, valid checksum |
| `p_location_name` | text | 1-100 characters |
| `p_address` | text | 3-200 characters |
| `p_city_id` | smallint | id from `cities` |
| `p_phone` | text | E.164, for example `+48500100200` |

**`update_my_company`** takes the same parameters plus `p_location_id` (uuid of the venue to edit). It edits the company the caller owns or manages, its venue, and the caller's own phone. **When the company is verified, `p_name` and `p_tax_id` must stay unchanged**, otherwise it fails with `company_locked`. Address, venue name, city and phone stay editable.

**`get_my_company()`** (for the owner or a manager) returns `null` (no company yet) or:

```json
{
  "company_id": "uuid", "name": "Restauracja X", "tax_id": "1234563218",
  "is_verified": false, "verified_at": null, "phone": "+48500100200",
  "locations": [{"id": "uuid", "name": "Kazimierz", "address": "ul. Długa 1", "city_id": 1, "city": "Kraków"}]
}
```

`locations` is an array (ordered by creation) for the future. In this iteration the app uses the first element only.

**Error codes** (the exception message is exactly one of these): `not_authenticated`, `not_an_employer`, `company_exists`, `invalid_name`, `invalid_tax_id`, `invalid_location`, `invalid_address`, `invalid_city`, `invalid_phone`, `no_company`, `company_locked`, `invalid_location_id`.

## 3. Scope

### 3.1 Routing

Extend `resolveArea` and its tests. The employer path is:

| State | Condition | Allowed area |
|---|---|---|
| Company setup | role `employer` and `get_my_company()` returns `null` | `(employer-setup)` |
| Awaiting verification | role `employer`, company exists, `is_verified` is `false` | `(awaiting-verification)` |
| Signed in | role `employer`, `is_verified` is `true` | `(app)` |

Signed-out, onboarding and worker states stay as in iterations 2 and 3. The company is loaded only when the role is `employer`. While it loads show the neutral loading view; if the query fails show the error view with "Try again" and "Sign out".

```
app/
  (employer-setup)/
    _layout.tsx          FormProvider for the whole form; step indicator; "Sign out"
    company.tsx          step 1 of 3
    location.tsx         step 2 of 3
    contact.tsx          step 3 of 3
  (awaiting-verification)/
    _layout.tsx
    index.tsx            status screen
    edit.tsx             edit company details
  (app)/
    index.tsx            employer: company summary (worker home unchanged)
    company/edit.tsx     employer only
```

### 3.2 Setup wizard (first time)

One form instance in the wizard layout; going back keeps the answers. **Nothing is saved until the last step.** "Sign out" stays available.

**Step 1: company** (`company.tsx`)
- **Company name** (required, 2-100 characters).
- **NIP** (required). The field accepts digits with spaces, dashes or dots and an optional leading "PL", and normalises to 10 digits. Validate length and checksum on the client (same algorithm as the backend).
- **Industry:** shown as read-only "Gastronomia" / "Gastronomy" (not sent to the backend).

**Step 2: first venue** (`location.tsx`)
- **Venue name** (required, 1-100 characters), for example "Kazimierz".
- **Street address** (required, 3-200 characters), free text.
- **City:** single choice from the `cities` table (only Kraków today), same component as the worker's city selection.

**Step 3: contact** (`contact.tsx`)
- **Phone (required):** international format, field starts with `+48`, same validation and normalisation as the worker's phone. Move the phone helpers to `lib/phone.ts` and reuse them in both features. Worker behaviour must not change (its tests keep passing).
- Helper text: the number is shown to a worker only after they accept your invitation.
- "Finish" calls `register_company`, disabled while running (no double submit). On success invalidate the company query; the route guard moves the user to the awaiting screen. Do not navigate by hand.

### 3.3 Awaiting verification screen (`(awaiting-verification)/index.tsx`)
- Title: "Weryfikujemy Twoją firmę" / "We are verifying your company".
- Explanation: the data is checked manually; after verification the employer can search for workers. No promise of a time frame.
- Summary of the submitted data (company, NIP, venue, address, city; phone is not shown).
- Buttons: **"Sprawdź status" / "Check status"** (refetches the company), **"Edytuj dane firmy" / "Edit company details"** and **"Wyloguj" / "Sign out"**. Pull-to-refresh also refetches.
- The app refetches the company when it returns to the foreground. No polling and no push notification.
- A line with the support contact: use one constant `SUPPORT_EMAIL` in `lib/config.ts`, placeholder value `support@example.com` (to be replaced; mention this in the final report).
- Nothing else is reachable for an unverified employer.

### 3.4 Edit company (shared form)
- `components`: the field groups (`sections.tsx`) are shared by the setup wizard and by one `CompanyForm`, which `(awaiting-verification)/edit.tsx` and `(app)/company/edit.tsx` use, prefilled from `get_my_company()` (first venue).
- Both edit screens call `update_my_company`.
- **When verified**, name and NIP are shown but disabled, with the helper text "Aby zmienić nazwę lub NIP, skontaktuj się z nami." / "To change the name or tax ID, contact us.".
- On success refetch the company and go back.

### 3.5 Employer home (`(app)/index.tsx`, employer only)
- Greeting and role label as before.
- **Company card:** name, NIP, "Zweryfikowana firma" / "Verified company" badge, venue name, address and city.
- **"Edytuj dane firmy" / "Edit company details"** opens `company/edit`.
- ~~A short note that searching for workers is coming soon.~~ Removed in iteration 5, which added "New request" and "My requests" here.
- "Sign out" stays available.

### 3.6 Data layer
- `features/employer/schemas.ts`: Zod schema for the form and for the `get_my_company` response (validate the RPC result at runtime).
- `features/employer/api.ts`: `getMyCompany`, `registerCompany`, `updateMyCompany` (map form values to RPC parameters).
- `features/employer/hooks.ts`: `useMyCompany`, `useRegisterCompany`, `useUpdateMyCompany`. Query key `['myCompany']`, invalidated after each mutation and on app foreground while the awaiting screen is shown.
- `features/employer/mappers.ts`: NIP normalisation and checksum, form to RPC parameters. Unit tested.
- Reuse `useCities` from iteration 3.

### 3.7 UI primitives
Reuse the existing ones (`Screen`, `Text`, `Button`, `TextField`, `SelectableCard`, `Chip`, `StepIndicator`). Add only what is missing: a simple `Badge` (for "Verified company") and a `StatusView` for the awaiting screen (icon placeholder, title, body, actions).

## 4. Out of scope

More than one venue per company, adding or inviting managers or other owners, a "rejected" verification state, push or e-mail notification when verified, document upload for verification, geocoding of the address (the city centre is the venue's point), other cities or industries, creating requests (iteration 5), searching workers (iteration 6), company logo or description, deleting the company or the account, a polling timer.

## 5. Error mapping

| Code | Message key | Where shown |
|---|---|---|
| `invalid_name` | `employer.errors.invalidName` | company step |
| `invalid_tax_id` | `employer.errors.invalidTaxId` | company step |
| `invalid_location`, `invalid_address` | `employer.errors.invalidLocation` | venue step |
| `invalid_phone` | `employer.errors.invalidPhone` | contact step |
| `company_locked` | `employer.errors.companyLocked` | edit screen |
| `company_exists` | refetch the company; the route guard handles navigation | |
| `not_an_employer`, `no_company`, `invalid_city`, `invalid_location_id` | `employer.errors.generic` (log the code in development) | error banner |
| `not_authenticated` or status 401 | sign the user out | login screen |
| network failure | `common.errors.network` | error banner |
| anything else | `common.errors.unknown` | error banner |

When a server error maps to a field, show the step or field that contains it.

## 6. i18n

New namespace: `employer`. Provide `pl` and `en`; Polish is the reference. Minimum keys:

| Key | PL | EN |
|---|---|---|
| `employer.setup.company.title` | Dane firmy | Company details |
| `employer.setup.company.name` | Nazwa firmy | Company name |
| `employer.setup.company.taxId` | NIP | Tax ID (NIP) |
| `employer.setup.company.industry` | Branża | Industry |
| `employer.setup.company.industryValue` | Gastronomia | Gastronomy |
| `employer.setup.location.title` | Twój pierwszy lokal | Your first venue |
| `employer.setup.location.name` | Nazwa lokalu | Venue name |
| `employer.setup.location.address` | Adres (ulica i numer) | Street address |
| `employer.setup.location.city` | Miasto | City |
| `employer.setup.contact.title` | Numer kontaktowy | Contact number |
| `employer.setup.contact.phoneHelp` | Pracownik zobaczy numer dopiero po zaakceptowaniu Twojego zaproszenia | A worker sees the number only after accepting your invitation |
| `employer.setup.finish` | Zakończ | Finish |
| `employer.awaiting.title` | Weryfikujemy Twoją firmę | We are verifying your company |
| `employer.awaiting.body` | Sprawdzamy dane ręcznie. Po weryfikacji będziesz mógł wyszukiwać pracowników. | We check the details manually. After verification you can search for workers. |
| `employer.awaiting.check` | Sprawdź status | Check status |
| `employer.awaiting.edit` | Edytuj dane firmy | Edit company details |
| `employer.awaiting.support` | Pytania? Napisz: {{email}} | Questions? Write to: {{email}} |
| `employer.home.verified` | Zweryfikowana firma | Verified company |
| `employer.home.edit` | Edytuj dane firmy | Edit company details |
| `employer.edit.locked` | Aby zmienić nazwę lub NIP, skontaktuj się z nami. | To change the name or tax ID, contact us. |

The agent completes the rest (including validation messages). The user reviews Polish copy.

## 7. Acceptance criteria

1. A new employer is sent to step 1 of the wizard and cannot reach any other area before finishing. A worker is never sent to it.
2. Each step blocks "Next" until its inputs are valid; errors appear inline in the current language. An invalid NIP (wrong checksum or length) is rejected on the client.
3. Going back and forward keeps all entered values; nothing is saved before "Finish".
4. After "Finish": the database has one `companies` row (`verified_at` empty, industry gastronomy), one `company_members` row with role `owner`, one `locations` row whose `city_id` is set, and `private_contacts.phone` in E.164. The user sees the awaiting screen.
5. Killing the app in the middle of the wizard returns the user to step 1; after finishing, the user stays on the awaiting screen.
6. While unverified, the user can only reach the awaiting screen and its edit screen; editing saves and the summary updates.
7. After an administrator sets `verified_at`, "Check status", pull-to-refresh or returning to the app moves the user to the employer home with the "Verified company" badge, without signing out.
8. On the verified edit screen name and NIP are disabled; address, venue name, city and phone can be changed and saved.
9. The client never writes `companies`, `company_members` or `locations` directly; all writes use the three functions. Verify in code.
10. No phone number is shown on summary cards or written to logs.
11. All text is available in Polish and English; layouts work on a small phone with the keyboard open.
12. `npx tsc --noEmit`, `npx expo lint`, `npx jest` and the Maestro flow pass. The worker tests still pass after the phone helpers move.

## 8. Tests

**Automated (Jest + RNTL):**
- `mappers`: NIP normalisation (spaces, dashes), checksum (valid, wrong checksum, wrong length), form to RPC parameters.
- `lib/phone.ts`: the cases already covered by the worker tests, moved with the code.
- Zod schema: each rule from section 2, empty required fields.
- `resolveArea`: add cases for an employer without a company, with an unverified company, with a verified company, and for a failed company query.
- Wizard: "Next" disabled until valid; values kept after going back.
- Edit form: name and NIP disabled when verified; enabled when unverified.
- Error mapping: each row of section 5.

**End-to-end (Maestro):** `.maestro/employer-setup.yaml`: register, choose employer, accept consents, complete the three steps, see the awaiting screen. `testID`s: `company-name`, `company-tax-id`, `venue-name`, `venue-address`, `city-<id>`, `employer-phone`, `wizard-next`, `wizard-finish`, `awaiting-title`, `awaiting-check`, `awaiting-edit`, `employer-home-company`, `company-edit-save`. A second flow (or step) that continues after verification needs the administrator step, which Maestro cannot do: document it as manual.

**Manual checklist (Expo Go):**
- [ ] Complete the wizard with a valid NIP (for example `1234563218`, a test number with a correct checksum).
- [ ] A wrong NIP (change the last digit) and a 9-digit NIP are rejected.
- [ ] Kill the app on step 2: returns to step 1.
- [ ] On the awaiting screen: edit the name and the address, save, see the changes.
- [ ] Verify the company in Studio (see appendix A), then pull to refresh: the app moves to the employer home.
- [ ] Put the app in the background before verifying, verify, then reopen: the app moves on.
- [ ] On the verified edit screen the name and NIP are disabled; the address and phone can be changed.
- [ ] Airplane mode on "Finish" shows the network message.
- [ ] English and Polish both complete.

## 9. Decisions (2026-12-09)

| Topic | Decision |
|---|---|
| Company fields | Name and NIP required (NIP checksum validated); industry fixed to gastronomy |
| Venue location | Free-text street address plus a city from the list; the point is the city centre |
| Employer phone | Required, international format, collected in this iteration |
| Unverified employer | Sees only the awaiting screen, may edit company details and sign out; cannot create requests |
| After verification | Name and NIP are locked; address, venue name, city and phone stay editable |
| Limits | One venue, one owner, no manager invitations, no "rejected" state, no push when verified |
| Writes | Company data is written only through `register_company` and `update_my_company` |
| Backend for iteration 5 | Blocking unverified employers from creating requests must be enforced in the backend (done in iteration 5: `create_request` returns `company_not_verified`) |

## 10. Definition of done

All acceptance criteria met, tests green, `docs/specs/CHANGELOG.md` updated, status set to "done", deferred items listed, and the placeholder `SUPPORT_EMAIL` reported to the user.

---

## Appendix A. Operations: verifying companies (manual, in Supabase Studio SQL editor)

Pending companies:

```sql
select c.id, c.name, c.tax_id, c.created_at,
       l.name as venue, l.address, l.city,
       p.first_name, u.email
from public.companies c
join public.company_members m on m.company_id = c.id and m.role = 'owner'
join public.profiles p on p.id = m.user_id
join auth.users u on u.id = m.user_id
left join public.locations l on l.company_id = c.id
where c.verified_at is null
order by c.created_at;
```

Check for the same NIP used twice before verifying:

```sql
select tax_id, count(*) from public.companies group by tax_id having count(*) > 1;
```

Verify one company:

```sql
update public.companies set verified_at = now() where id = '<company id>';
```
