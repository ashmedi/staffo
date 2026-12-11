# 01. Foundation, registration, login and session

Status: **done** (2026-12-08). Acceptance criteria 1-10 verified (Jest, plus manual checks on a phone in Expo Go). Deferred: criterion 11, the Maestro run (the flow is written; the emulator on the dev machine was too slow, run it on a USB-connected Android phone). Fixed 2026-12-10 (review F-02): cached server data is cleared however a session ends, not only on "Sign out". Fixed 2026-12-10 (review F-04): a read that fails because the session is gone now signs the user out. Changed 2026-12-10: forms stay above the keyboard on Android (confirmed on a phone). Changed 2026-12-10 (review F-26, Q-05): "Sign out" ends the session on this phone only and works offline.
Read first: `AGENTS.md`, `docs/specs/00-overview.md`.

## 1. Goal

A user can create an account with email and password, sign in, stay signed in after restarting the app, and sign out. The project foundation (Supabase client, theme, i18n, data layer, tests) is in place so later iterations only add features.

## 2. Backend prerequisites (not part of this iteration)

- Local or cloud Supabase running, with the schema from `001_mvp_schema.sql` applied.
- **Profile trigger applied:** a trigger on `auth.users` inserts a `profiles` row using `raw_user_meta_data->>'first_name'` (`handle_new_user`). Without it, registration works but the user has no profile.
- Email confirmation is **disabled** in the project used for development (`enable_confirmations = false` locally).
- Recommended, not blocking: raise the minimum password length in Supabase Auth settings to 8 (`minimum_password_length = 8` in `supabase/config.toml`) so it matches the client rule. The client enforces 8 either way.
- Environment: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` (publishable key) in `.env.local`. Android emulator uses `http://10.0.2.2:54321`; a physical phone uses the computer's LAN IP.

If a prerequisite is missing, stop and tell the user.

## 3. Scope

### 3.1 Foundation
1. Check the installed Expo SDK in `package.json` and report it. Report whether the user's Expo Go app matches that SDK.
2. Install and configure: `@supabase/supabase-js`, `expo-sqlite` (localStorage polyfill for session storage, as in the Expo Supabase guide), NativeWind and Tailwind (compatible versions), TanStack Query, React Hook Form, Zod, `@hookform/resolvers`, `i18next`, `react-i18next`, `expo-localization`, Jest tooling.
3. `lib/env.ts`: reads and validates the two env variables, throws a clear error if missing.
4. `lib/supabase.ts`: Supabase client with persisted session, `autoRefreshToken`, `detectSessionInUrl: false`, and an `AppState` listener that starts and stops auto-refresh.
5. `lib/queryClient.ts` and a `QueryClientProvider` in the root layout.
6. `theme/tokens.js` (types in `theme/tokens.d.ts`; CommonJS so the Tailwind config can load it) with the tokens from `AGENTS.md`, wired into the Tailwind config.
7. `i18n/` with Polish and English files. Language: follow the device language when it is Polish or English, otherwise fall back to Polish. No in-app language switch. Missing keys must be visible in development (log a warning).
8. Remove the demo content of the Expo tabs template (`EditScreenInfo`, demo tabs, modal, `Themed` helpers) and replace it with the structure below. Keep light mode only (`userInterfaceStyle: "light"`).
9. Generate `types/database.ts` from the schema and use it as `createClient<Database>`. If the user cannot run the generator, ask them to.
10. Jest configured with `jest-expo` and React Native Testing Library. Maestro folder `.maestro/` with a README.
11. App config (`app.json` or `app.config.*`): display name **Staffo**, slug `staffo`, `scheme` `staffo`. Do **not** change the iOS bundle identifier or Android package without asking the user for the exact values.

### 3.2 UI primitives (`components/ui/`)
- `Screen`: safe area, keyboard avoiding, scroll when needed, consistent padding.
- `Text`: variants `title`, `heading`, `body`, `caption`, `error`.
- `Button`: variants `primary`, `secondary`, `ghost`; loading and disabled states.
- `TextField`: label, helper and error text, optional show/hide toggle for passwords, `testID` support.
- `Logo` component showing `assets/images/logo.png` (replaced the text placeholder on 2026-12-09).

### 3.3 Screens and navigation

```
app/
  _layout.tsx        providers, session loading gate, route guard
  (auth)/
    _layout.tsx
    login.tsx
    register.tsx
  (app)/
    _layout.tsx
    index.tsx        placeholder home: greeting with first name, "Sign out" button
```

- While the session is loading, show a splash or neutral loading view. No flash of the login screen for signed-in users.
- Signed-out users can only reach `(auth)` routes. Signed-in users can only reach `(app)` routes.
- Navigation between login and register by a text link.

### 3.4 Register screen
Fields: **first name**, **email**, **password**, **repeat password**.
- Validation with Zod, shown inline after the first blur or submit:
  - first name: required, trimmed, 1-50 characters
  - email: valid format, trimmed, lowercased
  - password: at least 8 characters, no other complexity rules
  - repeat password: equals password
- Submit calls `supabase.auth.signUp({ email, password, options: { data: { first_name } } })`.
- Success with a session: navigate to `(app)`.
- Success **without** a session (email confirmation enabled): show an informational message that the user must confirm the email. The confirmation flow itself is out of scope.
- Errors are mapped to translated messages (section 5).
- No consent checkboxes in this iteration. They are added in iteration 2.

### 3.5 Login screen
Fields: **email**, **password**. Submit calls `supabase.auth.signInWithPassword`. Errors are mapped (section 5). No "forgot password" link yet.

### 3.6 Session handling
- `features/auth/` contains `api.ts` (calls), `schemas.ts` (Zod), `AuthProvider.tsx` (session state via `onAuthStateChange`), `hooks.ts` (`useSession`, `useSignIn`, `useSignUp`, `useSignOut`).
- On sign-out: call `supabase.auth.signOut({ scope: 'local' })` (this device only; works offline), clear the TanStack Query cache, return to login.
- Home reads the user's `profiles.first_name` through a query hook and shows it. If the profile row is missing, show a neutral fallback and log a warning (do not crash).

## 4. Out of scope

Email confirmation, password reset, social or phone login, role selection, any profile editing, phone numbers, push notifications, account deletion, dark mode, tablet layouts, analytics, crash reporting.

## 5. Error mapping

| Situation | Supabase signal | Message key |
|---|---|---|
| Wrong email or password | `invalid_credentials` | `auth.errors.invalidCredentials` |
| Email already registered | `user_already_exists` or `email_exists` | `auth.errors.emailTaken` |
| Password too weak | `weak_password` | `auth.errors.weakPassword` |
| Too many requests | `over_request_rate_limit` / status 429 | `auth.errors.rateLimited` |
| No connection | fetch or network failure | `common.errors.network` |
| Anything else | other | `common.errors.unknown` (log the code in development only) |

Messages must not reveal more than necessary (for example, login errors do not say which of email or password was wrong).

## 6. i18n keys (minimum)

Namespaces: `common`, `auth`. Provide both `pl` and `en`. Polish is the reference text. Examples:

| Key | PL | EN |
|---|---|---|
| `auth.login.title` | Zaloguj się | Sign in |
| `auth.login.submit` | Zaloguj | Sign in |
| `auth.register.title` | Załóż konto | Create account |
| `auth.register.submit` | Zarejestruj się | Sign up |
| `auth.fields.firstName` | Imię | First name |
| `auth.fields.email` | E-mail | Email |
| `auth.fields.password` | Hasło | Password |
| `auth.fields.passwordRepeat` | Powtórz hasło | Repeat password |
| `auth.validation.required` | To pole jest wymagane | This field is required |
| `auth.validation.emailInvalid` | Podaj poprawny adres e-mail | Enter a valid email address |
| `auth.validation.passwordMismatch` | Hasła nie są takie same | Passwords do not match |
| `home.signOut` | Wyloguj | Sign out |

The agent completes the rest. The user reviews Polish copy.

## 7. Acceptance criteria

1. A new user can register with valid data and lands on the home placeholder with their first name visible.
2. A registered user can sign out and sign in again.
3. Closing and reopening the app keeps the user signed in; after sign-out it does not.
4. Signed-out users cannot open `(app)` routes, and signed-in users cannot open `(auth)` routes (verify with a deep link or back navigation).
5. Each validation rule and each mapped error is shown inline with the translated message.
6. Switching the device language between Polish and English changes all visible text (other languages fall back to Polish); no hard-coded strings remain.
7. Submit buttons show a loading state and cannot be double-submitted.
8. The keyboard never covers the focused field or the submit button on a small phone.
9. No secrets in the repo; `.env.local` is git-ignored; no `secret` or `service_role` key anywhere.
10. `npx tsc --noEmit`, `npx expo lint` and `npx jest` pass.
11. The Maestro flow passes.

## 8. Tests

**Automated (Jest + RNTL):**
- Zod schemas: valid and invalid input for register and login.
- `TextField` shows error text and toggles password visibility.
- Register form: shows validation errors; calls the sign-up function with the expected payload (mock the API module, not `fetch`).
- Error mapping function: each row of section 5.

**End-to-end (Maestro, `.maestro/`):**
- `auth-register-login.yaml`: register a unique user, see home, sign out, sign in, see home. Use `testID`s: `register-first-name`, `register-email`, `register-password`, `register-password-repeat`, `register-submit`, `login-email`, `login-password`, `login-submit`, `home-greeting`, `home-sign-out`.
- Document in `.maestro/README.md` how to run it against Expo Go and later against a development build, and how test users are generated.

**Manual checklist (Expo Go, Android and iOS):**
- [ ] Register, sign out, sign in.
- [ ] Kill the app and reopen: still signed in.
- [ ] Wrong password shows the translated message.
- [ ] Existing email shows the translated message.
- [ ] Airplane mode shows the network message.
- [ ] Rotate device and open the keyboard on every form.
- [ ] Switch the device language to English and back.

## 9. Definition of done

All acceptance criteria met, tests green, `docs/specs/CHANGELOG.md` updated, this file's status set to "done", and a short note listing anything deferred.

## 10. Decisions and remaining questions

| # | Topic | Decision (2026-12-08) |
|---|---|---|
| Q1 | Consents (terms, privacy, 18+) | Not in this iteration; added in iteration 2 |
| Q2 | Password rule | Minimum 8 characters |
| Q3 | Name at registration | First name only |
| Q4 | Language | Follow device (pl or en), fall back to Polish, no in-app switch |
| Q5 | App name | Staffo, slug `staffo` |
| Q5b | Bundle identifier / Android package | `com.ashmedi.staffo` for both |
| Q6 | Expo SDK | SDK 58 (`expo` 58.1.1, React Native 0.88). The user's Expo Go must support SDK 58 |

**Implementation notes (2026-12-08):**
- NativeWind 4.2.7 (stable, Tailwind CSS 3.4). Its docs name Expo SDK 57; the SDK 58 Android bundle was built and the token classes compile. NativeWind 5 is still a release candidate.
- The Tailwind theme contains only the token values (colours, 4 pt spacing, radius 12/16, font sizes 12-28), so screens cannot use other values.
- `types/database.ts` is generated from the local Supabase schema (`supabase gen types typescript --db-url ...`).
- Route guard: `Stack.Protected` around the `(app)` and `(auth)` groups. The native splash screen stays visible until the stored session has been read.
