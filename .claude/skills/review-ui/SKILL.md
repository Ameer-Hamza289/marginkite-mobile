---
name: review-ui
description: Use when designing a MarginKite screen or component, and before calling it finished.
---

MarginKite is a working tool used many times a day, often one-handed. It should be calm, fast and plain.

## Designing

- One primary action per screen. Everything else is secondary. Decide what is seen first, second and third.
- Group with space before adding a divider or a card. Use the `spacing` and `radius` tokens, never loose numbers.
- A rounded thing inside another: inner radius = outer radius minus the padding.
- One accent colour: brand is for the primary action and links, danger for destructive ones, the rest neutral.
- Words use `Text` from `@/shared/ui` with a `size` and `color`; lint rejects React Native's own.
- The one thing a screen is about sits in an ink card (`<Card tone="ink">`); at most one on a screen.
- The next step of a long page stays in a `BottomBar`, under the thumb.
- Never say something with colour alone; add words or an icon.
- No gradients, glows or decoration. For every element ask whether removing it would hurt; if not, remove it.
- Money and counts that line up use `fontVariant: ['tabular-nums']`.
- Sentence case. Plain words, and name the action on a button ("Book courier", not "Submit").
- An empty screen says why it is empty and offers one next step when there is one.
- A destructive action is confirmed, and the confirmation says what will happen.

## Motion

- Something done many times a day does not animate. Otherwise animate only to show feedback, state or where
  something came from.
- Under 300 ms (press 100-160, sheet 200-300), ease-out, only `transform` and `opacity`.
- Never grow from nothing: start at 0.95 scale with opacity 0.
- Respect the phone's reduce-motion setting.

## Before calling it finished

Look at the running screen (CI attaches light and dark screenshots to each run) and confirm:

- Light and dark are both readable; colours come from `useColors`, text contrast at least 4.5:1.
- Touch targets are at least 44 points; the main action is reachable with a thumb.
- Largest phone font size does not clip or overlap, and nothing becomes unreachable.
- A screen reader names every control, and errors are read out (`useAnnounce`).
- Loading does not make the layout jump; a slow action shows progress and cannot be pressed twice.
- Normal, loading, empty, error, offline, success and disabled are all designed.
- Errors say what happened and what to do next.
- Money and dates use the store's currency and time zone.
- Long names, long addresses and large amounts still fit.
