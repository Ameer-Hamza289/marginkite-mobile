# MarginKite mobile: design

Date: 22 December 2026. Status: waiting for approval.

## Why

A store owner or staff member should be able to run the day's orders from a phone, without opening the web
dashboard. MarginKite's server already does the work (Shopify, couriers, Meta, profit). The app is a second screen
for it, not a second system.

**Goals**
- First release: daily operations. Later releases: everything the web dashboard does.
- Android and iOS from one codebase.
- Code a person can read and change without help.
- Behaviour proven by automated tests in CI, including failures, not only the happy path.

**Not in the first release**
Products, costing, expenses, supplies, COD money check, strategy, stats comparisons, settings and connections,
sign-up and invites, taking a new order, bulk actions, courier follow-up messages,
push notifications, booking with EasyPost (it buys a paid label and needs live price selection), removing a coupon
and cancelling a single parcel. Where an order needs one of these, the app says to use the web dashboard.

**Must never happen**
- An order booked, cancelled or changed twice, or without the person meaning it.
- The app showing an action as done when the server did not confirm it.
- A courier, Shopify or Meta key stored on the phone.

## Decisions already made

| Decision | Choice |
|---|---|
| First release | Daily operations |
| Repository | `Ameer-Hamza289/marginkite-mobile`, public since 2026-12-22 (free CI runners); `aboubakarch` is a collaborator |
| Platforms | Android and iOS |
| Merging | A person merges every pull request |

## Approaches considered

| Approach | Trade-off | |
|---|---|---|
| **React Native with Expo** | Little native code to maintain; cloud builds; native folders are generated, not edited. A rare native need requires a config plugin. | Chosen |
| React Native without Expo | Full native control, but two native projects to upgrade by hand. Nothing here needs it. | No |
| Web dashboard wrapped in a WebView | Fastest, but feels like a website, is hard to test and Apple often rejects it. | No |

## The screens

```
Log in ─► Home ─┬─► Orders ─► Order ─┬─► Book courier
                │                    ├─► Fix address
                │                    ├─► Record advance
                │                    ├─► Cancel order
                │                    └─► Parcel tracking
                └─► Account (switch store, log out)

Bottom tabs: Home · Orders · Account
```

| Screen | Shows | Can do |
|---|---|---|
| Log in | Email, password | Log in |
| Home | Today's orders, revenue and ad spend; return rate of the last 30 days; waiting tasks (to confirm, ready to book, needs attention) | Tap a task to open that list |
| Orders | Stage tabs as on the web, search by number, name or phone, pull to refresh | Open an order |
| Order | Customer, address, items, money and profit, return risk with reasons, flags, parcel status, activity | Call, WhatsApp, confirm, unconfirm, book, mark fulfilled, cancel, fix address, record advance, rebook at the new amount, request re-attempt |
| Book courier | The server's booking draft and its problems, recommended courier, city search | Change fields, then book after a summary to approve |
| Parcel tracking | Every courier scan | Open the courier's tracking page |
| Account | Signed-in user, store, app version | Switch store, log out |

Every screen has four designed states besides the normal one: loading, empty, error with a retry, and offline.

**Look:** the web dashboard's colours (brand `#2f7d57`, ink `#1f4d45`) and tone, light and dark, touch targets of
at least 44 points, labels for screen readers, text that follows the phone's font size. English only in the first
release, with all strings in one place so Urdu can be added.

**Money and dates** use the store's currency and time zone from the server, never the phone's.

## Talking to the server

The app uses the existing JSON API. Default address: `https://88-96-40-32.sslip.io`, set at build time.

| Need | Endpoint |
|---|---|
| Log in, log out | `POST /auth/login`, `POST /auth/logout` |
| Who am I, stores, switch | `GET /api/me`, `POST /api/stores/switch` |
| Home numbers | `GET /api/dashboard?from=&to=` (today, and the last 30 days for return rate) |
| Home task counts | `GET /api/ops/orders` (`counts`) |
| Auto-booking on or off | `GET /api/ops/service` |
| Order list, one order | `GET /api/ops/orders`, `GET /api/ops/orders/:id?courier=` |
| Actions | `POST /api/ops/orders/:id/{confirm,book,fulfill,cancel,address,address-ok,advance,rebook,reattempt}` |
| City search | `GET /api/couriers/:courier/cities?q=` |
| Parcel tracking | `GET /api/couriers/track/:number` |

**One change to the server** (a separate pull request in `tehreer-dashboard`): the web uses a browser cookie, which
is unreliable in a phone app. Log in will also return the session token when the app asks for it, and the server
will accept it as `Authorization: Bearer`, for log out too (so the session really ends). The web keeps working as
before. Like the web, the app sends the header `x-tj: 1` on every change. The token is kept in the phone's
encrypted storage (Keychain / Keystore). Sessions last 30 days, then the person logs in again.

**Rules the app follows**
- Every response is checked against a schema. A response that does not match shows an error, never half a screen.
- Reading is retried automatically. **Changing something is never retried automatically (except logging out, where twice does no harm).**
- Offline: the last loaded data can be read, marked with its age; actions are switched off. Nothing is queued.
- 401 returns to log in. A login with no store explains that a store is created on the web.
- If Shopify is not connected, Orders says so and points to the web. The server then answers with an invented
  sample store and only the dashboard reply says so (`connections.shopify.status` is `demo`), so no screen shows
  orders or counts before checking it. Changes to sample orders are refused (409).
- No customer data goes into logs. The only customer data on disk is a label or load sheet handed to the phone's
  own menu, which is removed when the app starts and at logging out.

**When a change does not clearly succeed.** The server answers 500 both when it refuses something and when it
fails halfway (a parcel booked but not saved, a courier cancelled but Shopify not, an advance partly recorded). So:
- A 500, a timeout or a dropped connection on a change means **outcome unknown**, never "failed". The app shows the
  server's message, reloads the order and shows what is true now.
- The server may still be working after a timeout. The action stays switched off until a reload has succeeded, and
  the person is told to check before trying again. This matters most for an advance, where repeating adds money twice.

**Before and after money actions**
- Book, cancel, rebook and record advance re-read the order first. If it changed, the person is shown the change and
  asked again. The server has no version check, so this narrows the gap but cannot close it.
- The approval summary says everything that will happen: booking also marks the order fulfilled in Shopify and may
  message the customer; cancel also cancels any parcel.
- "Booked, but not fulfilled in Shopify" is its own result, with a button to mark it fulfilled.
- **Confirm can book a real parcel** when the store has auto-booking on. The app reads that setting and says so
  before confirming.
  The same goes for fixing an address, marking it fine, or recording an advance on an order that is already confirmed:
  each lifts the hold that kept it from being booked.
- An advance on a booked order leaves the courier collecting the old amount. The app then offers **rebook**, and
  keeps warning until it is done.

**Home never shows made-up numbers as real.** The server returns sample data for a source that is not connected,
and zeros for one that failed, both as successful replies. Home reads `connections` and `sample`, and marks or hides
those figures. Each of Home's parts loads and fails on its own.

## How the code is organised

```
src/
  app/        routes only: each file connects a URL to a screen
  features/   auth · home · orders · order-actions · tracking · account
  shared/     api · ui (buttons, cards, states) · theme · format · config
```

- TypeScript in strict mode, no `any`.
- Expo Router for navigation, TanStack Query for server data, Zod for response schemas. No global state library.
- Screens show; hooks fetch and act; plain functions hold the rules and have no React in them.
- A feature imports from `shared` and from another feature only through its public `index.ts`.
- Lint fails CI on: a file over 200 lines, a function over 50 lines, high complexity, a broken import boundary.
- Names say what things are. Comments explain why, not what.

## Testing

| Layer | Tool | Covers |
|---|---|---|
| Unit | Jest | Money, dates, stage and action rules, response mapping |
| Integration | Jest, React Native Testing Library, Mock Service Worker | Each screen against a fake server: success and every failure below |
| Contract | Jest | The fake server's replies match the schemas and the real server |
| End to end | Maestro | The built app on an Android emulator and an iOS simulator: log in, confirm, book, cancel, track |

**Failures every action is tested against:** wrong password, expired session, not allowed, too many attempts,
server refusal with a message, failure halfway, server down, timeout, offline, malformed reply, double tap, order
changed by someone else meanwhile.

**Contract:** a test in `tehreer-dashboard` produces example replies from the real server code (with Shopify and
couriers faked). The app's tests use copies of them. A CI job compares the two when it has a read token for the
server repository; an admin of that repository has to provide the token.

Coverage must stay at 85% or higher, and 95% for the rule functions.

## CI

| When | Runs |
|---|---|
| Every pull request | Types, lint, format, unit and integration tests with coverage, Expo health check, dependency audit, secret scan, Android build and end-to-end tests |
| Merge to `main` and on demand | The above plus iOS build and end-to-end tests |

iOS runs less often because macOS runners are slow and scarce. GitHub does not yet *enforce* passing
checks here (branch protection is not set up), so merging only on green is a rule the person merging follows.

**Real orders are never touched by automated tests.** There is no test store with courier test keys, so CI proves
actions against fakes only. Before a release that includes an action, a person tries it once on a real order they
choose, and it is noted in the pull request.

## Definition of done

A task is done when: its tests (including failures) pass in CI, a reviewer agent has found nothing left to fix, any
screen has been looked at on a running app in light and dark, and a person has merged the pull request.

The repository carries this as `CLAUDE.md`, a pull request template, and skills for adding a screen, writing tests
and reviewing the interface.

## Milestones

Each is one or a few pull requests, in order.

1. Project scaffold, code standards, test setup, CI
2. Design system: theme and shared components with their states
3. Server: token login and example replies (in `tehreer-dashboard`)
4. API client, log in, log out, store switch
5. Home
6. Order list
7. Order detail and parcel tracking
8. Confirm, fix address, record advance
9. Book courier and fulfil
10. Cancel and re-attempt
11. End-to-end coverage, accessibility pass, release builds

## Calls made here that you may want to change

- Booking covers the Pakistani couriers (PostEx, Leopards, TCS); EasyPost stays on the web.
- Rebook is included, because recording an advance without it can make a customer pay twice.
- Home's return rate covers the last 30 days; today's would nearly always be empty.
- No test store is assumed. If there is a Shopify development store with courier test keys, say so: actions can then
  be tested for real before release.

## Needed from the owner, later

- Before installing on real iPhones or publishing: an Apple Developer account (99 USD a year), a Google Play
  account (25 USD once) and an Expo account.
- **A real domain before publishing.** The current address contains the server's IP. An installed app keeps pointing
  at it, so a server move would break every phone.
- For store review: a demo login with sample data.

## Left to the builder

Library versions, component details, exact layouts within the rules above, and the split of milestones into pull
requests.
