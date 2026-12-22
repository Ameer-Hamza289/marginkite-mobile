# MarginKite mobile

The MarginKite app for Android and iOS: day-to-day order operations for cash-on-delivery stores.

## Run it

Needs Node 24 (see `.nvmrc`).

```bash
npm ci
npm start
```

## Check it

```bash
npm run check
```

Types, lint, formatting and tests with coverage. CI runs the same, then builds the app and drives it with Maestro.

The tested build talks to a fake server (`npm run e2e:server`, in `e2e/`) instead of a real store. The steps it
takes are in `.maestro/`.

See `CLAUDE.md` for how the code is organised, and `docs/` for the design and plans.

To make a build people can install, see `docs/releasing.md`.
