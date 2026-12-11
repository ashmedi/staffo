# 02. Onboarding: role choice and consents

Status: **implemented, awaiting manual verification** (2026-12-09). Automated checks pass (tsc, lint, Jest). Not yet done: the manual checklist in Expo Go and the Maestro run (criteria 2-6 on a device, 11 for Maestro).
Read first: `AGENTS.md`, `docs/specs/00-overview.md`, `docs/specs/01-foundation-auth.md`.

## 1. Goal

Right after the first sign-in, a new user chooses **one role** (worker or employer) and accepts the required consents (terms, privacy policy, 18+). Until both are done, the user cannot reach the main app. Returning users who have finished onboarding go straight to the home screen.

## 2. Backend prerequisites (not part of this iteration)

Apply the migration `supabase/migrations/20261209060000_profile_role_and_onboarding.sql`. It:
- adds the enum `app_role` (`worker`, `employer`) and the nullable column `profiles.role`,
- adds a unique constraint on `consents (user_id, kind, version)`,
- removes the client's right to write `profiles.role` directly (the client may only write `first_name` and `avatar_path`),
- adds the RPC `complete_onboarding(p_role, p_legal_version)`, which in **one transaction** sets the role (only if it is still empty) and records three consents: `terms`, `privacy`, `adult`.

After applying it, regenerate `types/database.ts` (`supabase gen types typescript --local`). If the migration is missing or the types lack `profiles.role` and `complete_onboarding`, stop and tell the user.

Meaning of `profiles.role`: `null` = onboarding not finished; `worker` or `employer` = finished. There is no separate "onboarding done" flag.

## 3. Scope

### 3.1 Routing

The router has three states:

| State | Condition | Allowed area |
|---|---|---|
| Signed out | no session | `(auth)` |
| Onboarding | session, `profiles.role` is `null` | `(onboarding)` |
| Signed in | session, `profiles.role` is set | `(app)` |

- Implement the decision as a **pure function** `resolveArea(session, profile)` in `features/auth/` so it can be unit tested.
- While the profile is loading, show the same neutral loading view as for the session. No flashes of a wrong screen.
- If the session exists but the **profile row is missing or the query fails**, show an error view with "Try again" and "Sign out". Do not send the user to onboarding in that case (the RPC would fail).
- Structure:

```
app/
  (onboarding)/
    _layout.tsx
    role.tsx           step 1 of 2
    consents.tsx       step 2 of 2
    legal/[doc].tsx    doc = terms | privacy (placeholder text, read only)
```

### 3.2 Step 1: role choice (`role.tsx`)
- Title and short helper text.
- Two selectable cards, only one selectable at a time:
  - **Worker:** "Szukam pracy" / "I'm looking for work", with a one-line description.
  - **Employer:** "Szukam pracowników" / "I'm looking for staff", with a one-line description.
- "Continue" is disabled until a card is selected. It opens step 2 and passes the chosen role as a route parameter, validated with Zod (`worker` or `employer`). Nothing is saved yet.
- A text button "Sign out" is available (the user must never be trapped).
- A small step indicator shows "1 / 2".

### 3.3 Step 2: consents (`consents.tsx`)
- Three checkboxes, all required:
  1. "I accept the Terms of Service" (followed by a separate text button that opens `legal/terms`)
  2. "I have read the Privacy Policy" (followed by a separate text button that opens `legal/privacy`)
  3. "I confirm that I am at least 18 years old"
- "Finish" is disabled until all three are checked and while a request is running (no double submit).
- Submit calls `supabase.rpc('complete_onboarding', { p_role, p_legal_version: LEGAL_VERSION })`.
- On success: invalidate the profile query. The route guard then moves the user to `(app)`. Do not navigate by hand.
- On error `profile missing or role already set`: refetch the profile; if a role is now set, the guard handles navigation; otherwise show the generic error.
- Back button returns to step 1 with the role still selected. "Sign out" is available here too.
- `LEGAL_VERSION` is one constant (`'0.1-draft'`) in `features/onboarding/legal.ts`.

### 3.4 Legal placeholder screens
- `legal/[doc].tsx` renders the placeholder text from appendix A (Polish and English by the current language) in a scrollable view, with a visible **"Draft"** label at the top.
- The text lives in i18n files under the `legal` namespace. Keep one place to replace it later.

### 3.5 Home update
- The placeholder home from iteration 1 also shows the role label ("Worker" / "Employer") next to the greeting. No other change.

### 3.6 Data layer
- `features/profile/api.ts`: `getMyProfile()` returns `id`, `first_name`, `role` for the current user. `features/profile/hooks.ts`: `useMyProfile()`. Reuse or refactor the query from iteration 1's home screen. One query key for the profile.
- `features/onboarding/api.ts`: `completeOnboarding(role)`. `features/onboarding/hooks.ts`: `useCompleteOnboarding()`.
- On sign-out, the profile cache is cleared (already part of iteration 1).

### 3.7 UI primitives to add (`components/ui/`)
- `SelectableCard` (selected state, accessibility role `radio`).
- `Checkbox` with a label that can contain a tappable link (accessibility role `checkbox`). The consents screen does not use inline links: it shows separate "read" buttons (changed 2026-12-09, test ids `consent-terms-link`, `consent-privacy-link`).
- `StepIndicator` ("1 / 2").

## 4. Out of scope

Phone number (moves to iteration 3, see section 9), role switching or changing the role later, editing the profile, profile photo, re-asking for consent when the legal version changes, withdrawing consents, account deletion, final legal text, any worker or employer details.

## 5. Error mapping

| Situation | Signal | Message key |
|---|---|---|
| No connection | fetch or network failure | `common.errors.network` |
| Profile missing or role already set | exception text `profile missing or role already set` | handled as in 3.3 |
| Not authenticated (expired session) | exception `not authenticated` or status 401 | sign the user out and show the login screen |
| Anything else | other | `common.errors.unknown` |

## 6. i18n

New namespaces: `onboarding`, `legal`. Provide `pl` and `en`. Polish is the reference. Minimum keys:

| Key | PL | EN |
|---|---|---|
| `onboarding.role.title` | Kim jesteś? | Who are you? |
| `onboarding.role.worker.title` | Szukam pracy | I'm looking for work |
| `onboarding.role.worker.desc` | Dostawaj propozycje zmian dopasowane do Twojej dostępności | Get shift offers that match your availability |
| `onboarding.role.employer.title` | Szukam pracowników | I'm looking for staff |
| `onboarding.role.employer.desc` | Znajdź dostępnych ludzi, kiedy ich potrzebujesz | Find available people when you need them |
| `onboarding.continue` | Dalej | Continue |
| `onboarding.consents.title` | Jeszcze chwila | Almost there |
| `onboarding.consents.terms` | Akceptuję Regulamin | I accept the Terms of Service |
| `onboarding.consents.privacy` | Zapoznałem(-am) się z Polityką prywatności | I have read the Privacy Policy |
| `onboarding.consents.adult` | Mam ukończone 18 lat | I am at least 18 years old |
| `onboarding.finish` | Zakończ | Finish |
| `legal.draftBadge` | Wersja robocza | Draft |
| `home.role.worker` | Pracownik | Worker |
| `home.role.employer` | Pracodawca | Employer |

The agent completes the rest. The user reviews Polish copy.

## 7. Acceptance criteria

1. A newly registered user lands on step 1; they cannot reach `(app)` by any route or back navigation.
2. Choosing a role and accepting all three consents finishes onboarding and shows home with the role label.
3. After finishing, `profiles.role` is set and `consents` has exactly three rows (`terms`, `privacy`, `adult`) with version `0.1-draft` for that user.
4. Killing the app in the middle of onboarding returns the user to step 1; killing it after finishing keeps them on home.
5. A user who already has a role never sees onboarding (sign out and in again).
6. "Finish" stays disabled until all three boxes are checked and cannot be double-submitted; double taps create no duplicate rows.
7. Legal links open the placeholder screens, marked as a draft, in the current language.
8. The client never writes `profiles.role` directly (only through the RPC). Verify in code.
9. Missing profile or failed profile query shows the error view with "Try again" and "Sign out".
10. All text is translated; Polish and English both complete.
11. `npx tsc --noEmit`, `npx expo lint`, `npx jest` and the Maestro flow pass.

## 8. Tests

**Automated (Jest + RNTL):**
- `resolveArea`: signed out, session with loading profile, session with null role, session with role, session with profile error.
- Role params validation (Zod): valid and invalid values.
- Consents screen: "Finish" disabled until three boxes are checked; calls `completeOnboarding` once with the expected role and version (mock the API module); shows the error on failure.
- Role screen: "Continue" disabled until a card is selected.

**End-to-end (Maestro):** `.maestro/onboarding.yaml`: register a new user, choose a role, check three boxes, finish, see home with the role label. Add `testID`s: `role-card-worker`, `role-card-employer`, `role-continue`, `consent-terms`, `consent-privacy`, `consent-adult`, `consent-finish`, `home-role`. Extend the iteration 1 flow so registration continues into onboarding.

**Manual checklist (Expo Go):**
- [ ] New user: both steps, finish, see home.
- [ ] Kill the app between step 1 and step 2: returns to step 1.
- [ ] Back from step 2 keeps the selected role.
- [ ] Open both legal screens and return.
- [ ] Sign out from step 1 and step 2.
- [ ] Airplane mode on "Finish" shows the network message and keeps the user on the screen.
- [ ] In Supabase Studio: `profiles.role` set, three rows in `consents`.
- [ ] Switch device language to English and back.

## 9. Decisions (2026-12-09)

| Topic | Decision |
|---|---|
| Role storage | Column `profiles.role` in the database, set only via `complete_onboarding` (migration included) |
| Role switching | Not supported for now; one role per account |
| Legal texts | Placeholder text (appendix A), version `0.1-draft`, replaced later |
| Phone number | International format, required for workers only. **Not in this iteration:** it moves to iteration 3 (worker profile) |
| Employer phone | Later, probably with company setup in iteration 4 |

## 10. Definition of done

All acceptance criteria met, tests green, `docs/specs/CHANGELOG.md` updated, status set to "done", deferred items listed.

---

## Appendix A. Placeholder legal text

**This is draft text for development only. It is not legal advice and must be replaced with text reviewed by a lawyer before any public release.** In particular, the description of Staffo's role in arranging work needs legal review (see the risks section of the product concept).

### A.1 Terms of Service, Polish (`legal.terms`)

> **Regulamin (wersja robocza)**
>
> 1. **Czym jest Staffo.** Staffo to aplikacja, która pomaga firmom i osobom szukającym pracy znaleźć się nawzajem, gdy potrzebna jest szybka zmiana lub zastępstwo. Staffo umożliwia kontakt. Nie jest stroną umowy o pracę ani umowy cywilnoprawnej zawieranej między użytkownikami.
> 2. **Konto.** Konto może założyć osoba pełnoletnia. Podajesz prawdziwe dane i dbasz o bezpieczeństwo hasła.
> 3. **Dopasowanie.** Wzajemne zainteresowanie (dopasowanie) oznacza zgodę na kontakt. Nie oznacza zatrudnienia. Warunki współpracy, w tym wynagrodzenie, ustalają między sobą użytkownicy.
> 4. **Zasady korzystania.** Nie podawaj nieprawdziwych informacji, nie nękaj innych użytkowników i nie wykorzystuj aplikacji do celów niezgodnych z prawem.
> 5. **Dostępność usługi.** Dokładamy starań, aby aplikacja działała poprawnie, ale nie gwarantujemy, że zawsze znajdziesz pracownika lub pracę.
> 6. **Zmiany i kontakt.** Regulamin może się zmieniać. O istotnych zmianach poinformujemy w aplikacji. Kontakt: [adres e-mail do uzupełnienia].

### A.2 Terms of Service, English

> **Terms of Service (draft)**
>
> 1. **What Staffo is.** Staffo is an app that helps businesses and people looking for work find each other when a quick shift or replacement is needed. Staffo enables contact. It is not a party to any employment or other contract concluded between users.
> 2. **Account.** Only adults can create an account. You provide true information and keep your password secure.
> 3. **Matching.** Mutual interest (a match) means consent to be contacted. It does not mean employment. Users agree the terms of cooperation, including pay, between themselves.
> 4. **Rules of use.** Do not provide false information, harass other users or use the app for unlawful purposes.
> 5. **Availability.** We work to keep the app running well, but we do not guarantee that you will always find a worker or a job.
> 6. **Changes and contact.** These terms may change. We will announce important changes in the app. Contact: [email address to be added].

### A.3 Privacy Policy, Polish (`legal.privacy`)

> **Polityka prywatności (wersja robocza)**
>
> 1. **Administrator danych.** [Nazwa i adres administratora do uzupełnienia].
> 2. **Jakie dane zbieramy.** Adres e-mail, imię, wybraną rolę (pracownik lub pracodawca) oraz, w kolejnych krokach, dane potrzebne do działania aplikacji, takie jak lokalizacja, stanowiska, dostępność i numer telefonu.
> 3. **Po co ich używamy.** Aby prowadzić konto, dopasowywać pracowników i firmy oraz wysyłać powiadomienia związane z aplikacją.
> 4. **Komu je pokazujemy.** Numer telefonu jest widoczny dla drugiej strony dopiero po zaakceptowaniu dopasowania. Profil pracownika widzą wyłącznie zweryfikowane firmy, gdy pracownik jest widoczny i dostępny.
> 5. **Jak długo.** Dane przechowujemy, dopóki masz konto. [Szczegóły okresów przechowywania do uzupełnienia].
> 6. **Twoje prawa.** Możesz żądać dostępu do danych, ich poprawienia, usunięcia lub ograniczenia przetwarzania. [Podstawy prawne i dane kontaktowe do uzupełnienia].

### A.4 Privacy Policy, English

> **Privacy Policy (draft)**
>
> 1. **Data controller.** [Name and address to be added].
> 2. **Data we collect.** Email address, first name, your chosen role (worker or employer) and, in later steps, data the app needs to work, such as location, positions, availability and phone number.
> 3. **Why we use it.** To run your account, match workers and businesses, and send app-related notifications.
> 4. **Who sees it.** Your phone number is visible to the other side only after a match is accepted. A worker's profile is visible only to verified businesses, while the worker is visible and available.
> 5. **How long.** We keep your data while you have an account. [Retention details to be added].
> 6. **Your rights.** You can ask for access, correction, deletion or restriction of processing. [Legal bases and contact details to be added].
