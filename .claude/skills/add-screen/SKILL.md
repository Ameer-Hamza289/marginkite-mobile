---
name: add-screen
description: Use when adding a screen or route to the MarginKite mobile app.
---

1. Put the screen in `src/features/<feature>/` and export it from that feature's `index.ts`.
2. Add a one-line route file in `src/app/` that re-exports it.
3. Write the tests first (see the `write-tests` skill).
4. Design all five states: normal, loading, empty, error with retry, offline.
5. Build it from `src/shared/ui`; add a shared component only when a second screen needs it.
6. Give anything an end-to-end test taps a `testID`.
7. Check it with the `review-ui` skill.
