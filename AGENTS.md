# AGENTS.md

Shared instructions for AI coding tools (Claude Code, Cursor). Read this file fully before every task.

## Project

**Staffo** is a mobile app that lets businesses quickly find **available workers** (first segment: gastronomy, Kraków) and lets workers receive proposals matching their skills, location and availability. It is a marketplace, not a job board: employers do not publish job ads; they send short availability requests to matching workers.

- One app, two roles: **worker** and **employer**. The role is chosen after registration.
- UI language: Polish by default, English available. i18n is set up from day 0.
- Light mode only.
- Product context and roadmap: `docs/specs/00-overview.md`.
- Work is split into **iterations**. Each iteration has its own spec in `docs/specs/NN-*.md`.

## How to work (rules for the AI)

1. Work on **one iteration at a time**. Implement only the spec the user points you to.
2. Before writing code: read this file, `docs/specs/00-overview.md` and the iteration spec. Then post a short plan (files to create or change, libraries to add) and wait for approval if the plan deviates from the spec.
3. **Do not assume.** If the spec is ambiguous, contradictory or silent on something that matters, stop and ask. Never silently pick a behaviour.
4. Respect **Out of scope** sections. Do not build "while we're here" features.
5. **Do not change the backend.** Supabase (schema, RLS, functions, migrations) lives in a separate folder and is maintained separately. If the app needs a backend change, stop and describe exactly what is needed.
6. Prefer small, reviewable commits. Do not commit `.env*` files.
7. Finish every task with: what was done, what was not done, how it was verified, and the acceptance-criteria checklist from the spec (ticked or not).
8. When you add or change behaviour, update the spec's status line and `docs/specs/CHANGELOG.md`.

## Tech stack

| Area | Choice |
|---|---|
| Framework | Expo + React Native, TypeScript (`strict: true`). Use the SDK version already in `package.json`. Do not upgrade the SDK unless a spec says so |
| Navigation | Expo Router (file-based). Route guards via the router's protected-routes API (verify the API for the installed SDK in the Expo docs) |
| Backend client | `@supabase/supabase-js` |
| Server state | TanStack Query |
| Forms and validation | React Hook Form + Zod (`@hookform/resolvers`) |
| Styling | NativeWind (Tailwind CSS for React Native) plus our own small component set. Check the NativeWind version that is compatible with the installed Expo SDK before installing and report it |
| i18n | `i18next` + `react-i18next` + `expo-localization` |
| Unit and component tests | Jest (`jest-expo`) + React Native Testing Library |
| End-to-end | Maestro flows in `.maestro/` |

Rules for dependencies:
- Install Expo-compatible packages with `npx expo install <pkg>`, not plain `npm install`.
- Do not add a library that is not listed in a spec without asking. Explain why it is needed.
- Always read the official docs for the **installed** version. Do not rely on memory for APIs that change between versions.

## Project structure

```
app/                    Expo Router routes only (thin screens)
  _layout.tsx           providers + route guard
  (auth)/               login, register
  (app)/                signed-in area
    (tabs)/             bottom tabs by role; other screens push on top of them
components/ui/          design-system primitives (Button, TextField, Screen, Text...)
features/<feature>/     api.ts (Supabase calls), hooks.ts (TanStack Query), schemas.ts (Zod), components/
lib/                    supabase.ts, queryClient.ts, env.ts, utils
i18n/                   index.ts, locales/pl.json, locales/en.json
theme/                  tokens (colours, spacing, radius, typography)
types/database.ts       generated from the Supabase schema (do not edit by hand)
.maestro/               end-to-end flows
docs/specs/             specs and changelog
```

Screens in `app/` stay thin: they compose components and call hooks. Supabase calls live only in `features/*/api.ts`.

## Coding conventions

- TypeScript strict, no `any` unless justified in a comment.
- Function components and hooks. Named exports for components, default export only where Expo Router requires it.
- All user-visible strings go through i18n (`t('namespace.key')`). No hard-coded Polish or English text in components.
- No hard-coded colours, spacing or font sizes in screens. Use theme tokens or NativeWind classes mapped to them.
- Every interactive element has an accessibility label or visible text and a minimum touch target of 44x44 pt.
- Every screen handles **loading, empty, error and success** states where relevant.
- Never log passwords, tokens or full user objects.
- Only the Supabase **publishable** key may exist in the app. Never use `secret` or `service_role` keys. Environment variables use the `EXPO_PUBLIC_` prefix and are read in one place: `lib/env.ts` (fails loudly if missing).
- Database types come from `supabase gen types typescript`. If the schema changed and types look outdated, ask the user to regenerate them.

## Design principles

Modern and simple: lots of white space, one primary colour, clear hierarchy, few elements per screen, rounded corners, calm motion.

Placeholder tokens (the name Staffo is confirmed, but logo and brand colours are not; replace these when they are, and keep them in `theme/` only):

| Token | Value |
|---|---|
| `primary` | `#D0FE1D` |
| `primary-foreground` | `#172033` (dark text on the lime primary) |
| `background` | `#FFFFFF` |
| `surface` | `#F3F6F8` |
| `border` | `#DDE4EA` |
| `text` | `#172033` |
| `text-muted` | `#6B778C` |
| `danger` | `#DC2626` |
| `success` | `#16A34A` |
| Spacing | 4 pt scale (4, 8, 12, 16, 24, 32) |
| Radius | 12 (controls), 16 (cards) |
| Font | system font; sizes 12, 14, 16, 20, 28 |

## Verification before saying "done"

```
npx tsc --noEmit
npx expo lint
npx jest
```

All must pass. Then run the manual checklist from the spec in Expo Go (or a development build, where the spec requires it).
