# End-to-end tests (Maestro)

Flows in this folder drive the real app against a real Supabase backend.

## Prerequisites

- [Maestro CLI](https://docs.maestro.dev) installed (`maestro --version`).
- An Android emulator or iOS simulator running (or an Android phone connected over adb).
- The Supabase backend running with **email confirmation disabled** (see `docs/specs/01-foundation-auth.md`, section 2),
  and `.env.local` filled in (copy `.env.example`).

## Flows

| Flow | What it checks |
|---|---|
| `auth-code-screens.yaml` | the confirmation-code and forgot-password screens render (needs email confirmation **on**, unlike the other flows) |
| `block-report.yaml` | as a verified employer with a matching worker: report them, block them, the card disappears |
| `auth-register-login.yaml` | register a unique user, finish onboarding and the worker setup, see home, sign out, sign in, see home |
| `onboarding.yaml` | register a unique user, choose the employer role, accept the consents, land in the company setup |
| `employer-setup.yaml` | register, choose employer, accept consents, complete the three company steps, see the awaiting screen, edit the company there (verification is a manual step, see spec 04) |
| `employer-request.yaml` | sign in as a verified test employer, create a single-shift request, see it in Active, open it, mark it as filled, see it in Archive (see "Verified test employer" below) |
| `employer-invite.yaml` | sign in as a verified employer with an open request, find workers, invite one, dismiss one, see one pending invitation (see "Seeding for employer-invite" below) |
| `worker-respond.yaml` | sign in as an invited worker, accept the invitation, see the employer phone (see "Seeding for worker-respond..." below) |
| `employer-sees-contact.yaml` | sign in as the employer, open the request, see the accepted worker phone and "Accepted: n of N" |
| `worker-setup.yaml` | register, choose worker, accept consents, complete the four setup steps, see the summary, toggle visibility, confirm availability |
| `worker-photo-placeholder.yaml` | register a worker, finish the setup, see the avatar with the edit badge on home, open the photo screen (the system photo picker cannot be automated, see spec 09) |

The flows of spec 11 need the seeding below: `worker-cancel-shift.yaml` (instead of `worker-respond.yaml`,
with a pending invitation), then `employer-sees-reopened.yaml`; `employer-remove-worker.yaml` needs a request
with an accepted worker. `worker-cancel-shift.yaml` and `employer-remove-worker.yaml` change real data: run them
against test accounts only.

| Flow | What it checks |
|---|---|
| `worker-cancel-shift.yaml` | accept an invitation, see the shift in "Zmiany", cancel it, see it in "Past" |
| `employer-sees-reopened.yaml` | the request is open again with "Brakuje: n" and "Odwołał(a) udział" |
| `employer-remove-worker.yaml` | remove an accepted worker from the request details |

## Run against Expo Go

1. Start the dev server: `npx expo start`.
2. Note the URL Expo prints (for example `exp://192.168.1.20:8081`). On the Android emulator,
   `exp://127.0.0.1:8081` usually works after `adb reverse tcp:8081 tcp:8081`.
3. Run:

   ```sh
   maestro test .maestro/auth-register-login.yaml -e APP_URL=exp://127.0.0.1:8081
   ```

`APP_ID` defaults to Expo Go (`host.exp.exponent`). `launchApp: clearState: true` clears Expo Go's
storage, so every run starts signed out.

## Run against a development build (later iterations)

```sh
maestro test .maestro/auth-register-login.yaml -e APP_ID=com.ashmedi.staffo -e APP_URL=staffo://
```

## Test users

Each run registers a new user `maestro+<timestamp>@<EMAIL_DOMAIN>` (default domain `example.com`)
with first name `Maestro` and password `maestro-pass-123`. Override with `-e EMAIL_DOMAIN=...`,
`-e PASSWORD=...` or `-e FIRST_NAME=...`.

Test users are not deleted automatically. Remove them from the **local** database when needed,
for example in Supabase Studio (Authentication → Users, filter `maestro+`). Do not run this flow
against production.

## Verified test employer

`employer-request.yaml` needs an employer whose company is verified. Prepare one once:

1. Register in the app (or run `employer-setup.yaml`), choose the employer role and finish the company setup.
2. Verify the company in Supabase Studio (SQL editor), see `docs/specs/04-employer-company.md`, appendix A:
   `update public.companies set verified_at = now() where id = '<company id>';`
3. Run the flow with that account:
   `maestro test .maestro/employer-request.yaml -e EMAIL=<email> -e PASSWORD=<password>`

The flow creates a real request each run (it marks it as filled at the end).

## Seeding for employer-invite

`employer-invite.yaml` needs the verified test employer from above, who has an **open** request, and at least two
workers matching it. Create the workers through the app (finish the wizard) with the same position, the same city,
status "available now", and no minimum rate above the request's rate. Create one more worker who does not fit
(for example another position) to check that it is not listed. The flow invites the first worker and dismisses the
second; to repeat it, create a new open request in the app and new workers, because invited and dismissed
workers never return for the same request.

## Seeding for worker-respond and employer-sees-contact

Run `employer-invite.yaml` first (it invites the first matching worker), then `worker-respond.yaml` with **that
worker's** account, then `employer-sees-contact.yaml` with the employer's account. The confirmation before accepting
is a native dialog without a testID, so the flow taps it by its text ("Potwierdź" or "Confirm"). Opening the dialer
(`Call`) is not automated; check it by hand.
