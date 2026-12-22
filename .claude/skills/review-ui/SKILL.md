---
name: review-ui
description: Use before calling any MarginKite screen finished.
---

Look at the running screen, on Android and where possible iOS, then confirm:

- Light and dark are both readable; colours come from `useColors`.
- Touch targets are at least 44 points; the main action is reachable with a thumb.
- Largest phone font size does not clip or overlap.
- A screen reader announces every control with a meaningful name.
- Loading does not make the layout jump; a slow action shows progress and cannot be pressed twice.
- Errors say what happened and what to do next, in plain words.
- Money and dates use the store's currency and time zone.
- Long names, long addresses and large amounts still fit.
