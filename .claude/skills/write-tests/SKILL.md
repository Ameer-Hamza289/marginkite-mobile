---
name: write-tests
description: Use before writing or changing behaviour in the MarginKite mobile app.
---

Write the test, watch it fail, then write the code.

- Unit tests sit in `__tests__` beside the code. Route tests sit in `tests/` (never inside `src/app`).
- Test what a person sees and does (roles, text), not component internals.
- `render`, `renderHook` and `fireEvent` are async in this version: always `await` them.

For anything that talks to the server, cover: wrong password, expired session, not allowed, too many attempts,
refusal with a message, failure halfway, server down, timeout, offline, malformed reply, double tap, order changed
by someone else.

A test name states the behaviour: "keeps the action switched off until the order is reloaded".
