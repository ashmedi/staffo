# Staffo MVP: business report

Date: 2026-12-11. Based on the code and specs in the repository. Technical detail is in [mvp-technical-report.md](mvp-technical-report.md).

## 1. Summary

Staffo helps a business find an **available worker fast**, for a shift or a replacement. It is not a job board: the employer does not publish an ad and wait. They describe the need, see who is available and invite the people they want. The first market is **gastronomy in Kraków**.

**The planned MVP is built.** The whole loop works in code, from registration to the moment both sides have each other's phone number. **It is not yet ready for the public**: most of it has not been walked through by hand on a phone, the legal texts are drafts, and a few things that a public release needs do not exist yet (section 7).

| Question | Answer |
|---|---|
| Are the core features there? | Yes, all nine planned iterations (plus one small addition) |
| Do the automated tests pass? | Yes (543 tests, 2026-12-11) |
| Has it been tested by a person end to end? | Only partly. Sign-up and login were checked on a phone; the other manual checklists are open |
| Ready for a few invited testers? | Yes, after a short round of fixes and a manual run-through |
| Ready for an app store release? | No |

## 2. The problem and the answer

A restaurant is short a waiter on Saturday. Today the manager calls around or posts in a group and does not know who is actually free.

In Staffo, workers keep their **availability** up to date. The manager enters position, time and rate, gets a list of people who fit *that* shift, and invites them. A worker answers with one tap. After "yes", they talk directly by phone, WhatsApp or SMS.

**What Staffo does not do:** it does not employ anyone, set pay, handle contracts or take part in payments. An accepted invitation means "you may contact me", not "I am hired".

## 3. Users and their journeys

### Worker
1. Creates an account (name, e-mail, password), chooses "I'm looking for work", accepts terms, privacy policy and 18+.
2. Fills in a profile in four short steps: positions and experience, area, availability, phone and a few words.
3. Optionally adds a photo.
4. Receives an invitation, with a push notification on Android.
5. Sees company, venue, time, rate and when the invitation expires. Accepts or declines.
6. After accepting, sees the employer's phone number.

The worker stays in control: they can hide their profile with one switch, change availability, and confirm "I am still available".

### Employer
1. Creates an account, chooses "I'm looking for staff", accepts the consents.
2. Registers the company (name, tax number) and the venue, and leaves a phone number.
3. **Waits for manual verification** by the Staffo team.
4. Creates a request: position, type (single shift, casual, permanent), time, hourly rate, number of people, minimum experience.
5. Sees matching workers and invites or dismisses them.
6. Is notified of answers; for each "yes", sees the worker's phone number.
7. Closes the request: "filled" or "cancelled".

## 4. What is in the MVP

| Capability | What the user gets |
|---|---|
| Accounts | E-mail and password; stays signed in |
| Two roles in one app | Worker or employer, chosen once |
| Worker profile | Four positions (waiter, cook, bartender, kitchen help), experience, availability, minimum rate, short description, photo |
| Company verification | Only verified businesses can search for and contact workers |
| Requests | Create, repeat a similar one, mark as filled, cancel; active and archive lists |
| Matching | Only workers who fit the position, experience, date, rate and area, and who have no clashing accepted shift |
| Invitations | Send, withdraw, accept, decline; expire after 24 hours or at the shift start |
| Contact | Call, WhatsApp, SMS, copy number |
| Notifications | New, accepted, declined, withdrawn, cancelled (Android) |
| Languages | Polish and English, following the phone's setting |

## 5. Business rules worth knowing

- **Privacy first.** A phone number is shown only after the worker accepts. Search results show first name, experience, availability, minimum rate, description and photo, never a surname or phone.
- **Verification is the trust gate.** An unverified business sees only a "we are checking your details" screen.
- **The headcount is a target, not a cap.** More workers can accept than requested; the employer decides whom to take.
- **Limits.** Up to 30 invitations per request, up to 50 search results, requests at most 90 days ahead.
- **Ranking.** The most recently confirmed availability comes first, then the most experience. There is no paid placement and no score.
- **Answers are final.** A worker cannot take back an accept or a decline.

## 6. What it takes to operate

There is no admin panel. Someone has to do these by hand in the database console:

| Task | How often |
|---|---|
| Check and verify new companies (including duplicate tax numbers) | Every new employer. Employers are **not** notified when approved; they see it when they next open the app |
| Remove inappropriate photos | When reported or noticed. There is no report button and no automatic check |
| Answer support e-mails | The address shown in the app is still a placeholder |

Verification speed directly limits how fast employers can start, so it needs an owner and a promised response time.

## 7. Gaps before a public launch

### Must have

| Gap | Why it matters |
|---|---|
| Final legal texts (terms, privacy policy), reviewed by a lawyer | The app shows drafts with blanks for the company's name and contact. Staffo's role in arranging work needs legal review |
| Account and data deletion | Required by GDPR, and app stores require it for apps with sign-up |
| Password reset | Today a forgotten password means a lost account |
| E-mail confirmation | Anyone can register with an address that is not theirs |
| Real support e-mail | Employers waiting for verification currently write to nobody |
| Manual testing on real phones | Delivery of notifications, calls, camera and layouts are only partly checked |

### Should have

| Gap | Effect |
|---|---|
| Analytics and crash reporting | Without them you cannot tell whether the product works or where it breaks |
| iPhone support | Notifications are Android only and the app has not been tested on iOS |
| Easier-to-see selections and a bigger settings button | Accessibility; includes the role choice, which cannot be undone |
| Notify employers when verified | Otherwise they may never come back |

## 8. Known limitations of the product as built

- **Matching is by city, not distance.** Everyone is placed at the centre of Kraków, so the "maximum distance" a worker picks has no practical effect yet.
- **One city, one industry, one venue per company.**
- **Availability can go stale.** Workers can confirm it, but nothing reminds them and old profiles are not filtered out.
- **Multi-day work is matched on the first day only.**
- **Workers cannot browse requests or apply**; they only receive invitations.
- **No cancelling after accepting.** People have to sort it out by phone.
- **No ratings, chat or history of completed shifts**, so there is no way to know whether a shift actually happened.
- **No revenue mechanism.** Payments and subscriptions were left out on purpose.
- **Notification texts are Polish only.**

## 9. Risks

| Risk | Why | Possible response |
|---|---|---|
| Empty marketplace | An employer who finds nobody will not return | Recruit workers in Kraków before inviting businesses |
| Stale availability | Invitations go unanswered | Reminders to confirm; hide long-unconfirmed profiles |
| Off-platform repeat business | After the first contact both sides have the phone number | Add value that repeats: saved workers, ratings, quick re-invite |
| No-shows | No consequence and no record | "Did the shift happen?" follow-up and ratings (already noted as a later idea) |
| Legal classification | Arranging work can be a regulated activity | Legal advice before public release |
| Manual verification becomes a bottleneck | One person, database console | A small admin tool once volume grows |

## 10. Suggested next steps

1. **Fix before testers:** support e-mail, selection visibility, settings button.
2. **Run the manual checklists** on two real phones.
3. **Closed pilot:** a handful of venues and a few dozen workers in Kraków.
4. **Decide what to measure** and add analytics. Suggested: share of requests with at least one accept, time from request to first accept, invitation response rate, repeat requests per company.
5. **Before the store release:** the "must have" list in section 7.
6. **Then choose from:** reminders and ratings, worker applications, exact location, more cities or industries, pricing.
