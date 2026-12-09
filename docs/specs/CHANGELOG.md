# Changelog

## Unreleased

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
