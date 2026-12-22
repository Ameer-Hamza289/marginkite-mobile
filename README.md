# MarginKite mobile

The MarginKite app for Android and iOS: day-to-day order operations for cash-on-delivery stores.

## Run it

Needs Node 22 or newer.

```bash
npm ci
npm start
```

## Check it

```bash
npm run check
```

Types, lint, formatting and tests with coverage. CI runs the same, then builds the app and drives it with Maestro.

`EXPO_PUBLIC_API_URL` points the app at another server (https only).

See `CLAUDE.md` for how the code is organised, and `docs/` for the design and plans.
