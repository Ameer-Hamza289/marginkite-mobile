# MarginKite mobile

Android and iOS app for MarginKite: day-to-day order operations for cash-on-delivery stores. The server lives in
the `aboubakarch/tehreer-dashboard` repository. The product is called MarginKite everywhere.

Design: `docs/superpowers/specs/`. Plans: `docs/superpowers/plans/`. Tasks: GitHub issues.

## Expo changes every release

Do not write Expo, EAS or React Native code from memory. Read the `expo` major version in `package.json`, then the
docs at `https://docs.expo.dev/versions/v<major>.0.0/` (index: `https://docs.expo.dev/llms.txt`). Add native
libraries with `npx expo install`. Never create or edit `android/` or `ios/`; they are generated.

## TypeScript only

App code and tests are TypeScript in strict mode; lint rejects `.js` and `.jsx` under `src`. JavaScript is only for
tool config files and the lint rule in `scripts/eslint`, because their tools load them that way.

## Where code goes

| Folder                | Holds                                                                   |
| --------------------- | ----------------------------------------------------------------------- |
| `src/app`             | Routes only. A file re-exports a screen; no logic, no styles, no tests. |
| `src/features/<name>` | One part of the product. Others import only from its `index.ts`.        |
| `src/shared`          | Used by several features. Knows nothing about any of them.              |

Screens show, hooks fetch and act, plain functions hold the rules.

## Writing code people can read

- Name things for what they are: `ordersWaitingToBook`, not `data` or `filtered`.
- One function does one thing. If it needs a heading comment inside, split it.
- Prefer a plain `if` and an early return to nested or chained ternaries.
- No clever one-liners, and no abstraction until a second real use exists.
- Comments say why. The code says what.
- Delete unused code; do not comment it out.

Lint enforces the limits (200 lines of code a file, 50 a function, complexity 10, no `any`, import boundaries). Do not
disable a rule to get past it; split the code.

## Money and orders

A reply with status 500, or no reply, does not mean a change failed. Never retry a change automatically; logging out is the
one exception, as doing it twice is harmless. The spec
section "Talking to the server" is binding.

## Before saying a task is done

1. `npm run check` passes.
2. Failure cases are tested, not only success.
3. A screen has been seen running, in light and dark.
4. CI is green and a reviewer agent has nothing left to fix.
5. A person merges. Never merge yourself.
