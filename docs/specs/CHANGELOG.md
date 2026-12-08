# Changelog

## Unreleased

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
