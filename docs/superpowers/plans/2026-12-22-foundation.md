# Foundation Implementation Plan (milestone 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A MarginKite app that starts, shows its three tabs, and is guarded by CI that fails on bad code.

**Architecture:** Expo app with routes in `src/app`, features in `src/features`, shared code in `src/shared`.
Code standards are lint rules, not advice. Later milestones each get their own plan.

**Tech Stack:** Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 (strict), Expo Router, Jest (jest-expo),
React Native Testing Library 14 (`render` and `fireEvent` are async), Maestro, GitHub Actions. npm.

**Spec:** `docs/superpowers/specs/2026-12-22-mobile-app-design.md`

## Global Constraints

- App name `MarginKite`; bundle id and Android package `com.marginkite.app`.
- No `any`. A file is at most 200 lines, a function at most 50, complexity at most 10.
- `shared` imports no feature; a feature imports another only through its `index.ts`; routes hold no logic.
- Colours: brand `#2f7d57`, ink `#1f4d45`. Light and dark. Touch targets at least 44 points.
- Coverage at least 85% overall; untested files count.
- LF line endings (development is on Windows, CI on Linux).

## Review Focus

- A lint limit or import boundary that silently does nothing → a test lints a bad sample and expects the error.
- A file with no test hiding from coverage → coverage collects from all of `src`.
- Phone in dark mode → text stays readable (theme follows the system).
- App crashes on start while CI stays green → the end-to-end flow launches the real build.
- A secret committed by mistake → CI scans the history.

## Task 1: Scaffold and test setup

**Files:** `package.json`, `app.json`, `tsconfig.json` (alias `@/*` → `src/*`), `jest.config.js`, `.gitattributes`,
`src/app/_layout.tsx`, `src/app/(tabs)/{_layout,index,orders,account}.tsx`,
`src/features/{home,orders,account}/{index.ts,*Screen.tsx}`, `src/shared/theme/{colors.ts,useColors.ts,index.ts}`,
`src/shared/ui/{Screen.tsx,index.ts}`, `src/shared/config/index.ts`.

**Produces:** `useColors(): Colors`; `<Screen title: string>`; `config.apiUrl: string` (from
`EXPO_PUBLIC_API_URL`, default `https://88-96-40-32.sslip.io`, trailing slash removed).

- [ ] Failing tests: `Screen` shows its title as a header; `useColors` returns different `background` in light and
  dark; `resolveApiUrl(undefined)` is the default, `resolveApiUrl('https://x.test/')` is `https://x.test`,
  `resolveApiUrl('http://x.test')` throws (no plain http); each tab route shows its title.
- [ ] Implement; `npm test`, `npm run typecheck` pass. Commit.

## Task 2: Code standards and project skills

**Files:** `eslint.config.js`, `.prettierrc`, `scripts/__tests__/lint-rules.test.js`, `CLAUDE.md`,
`.github/pull_request_template.md`, `.claude/skills/{add-screen,write-tests,review-ui}/SKILL.md`, `README.md`.

- [ ] Failing test: linting sample text placed at a virtual path reports `max-lines`, `max-lines-per-function`,
  `complexity`, `@typescript-eslint/no-explicit-any`, and an import error for `shared` → `features` and for
  `features/a` → `features/b/Internal`.
- [ ] Configure; `npm run lint`, `npm run format:check`, `npm test` pass. Commit.

## Task 3: CI

**Files:** `.github/workflows/{ci,ios}.yml`, `.maestro/smoke.yaml`.

- [ ] `ci.yml` (pull requests and `main`): `checks` (typecheck, lint, format, tests with coverage, `expo-doctor`,
  `npm audit --omit=dev --audit-level=critical` (Expo's build tools have unfixed high advisories), gitleaks) and `android` (prebuild, release APK, emulator, Maestro).
- [ ] `ios.yml` (`main` and manual): prebuild, simulator build, Maestro.
- [ ] `smoke.yaml`: launch, see `Home`, tap `Orders`, see `Orders`, tap `Account`, see `Account`.
- [ ] Push, open the pull request, fix until every job is green.

## Later milestones

The spec lists them; each is a GitHub issue and gets its own plan when it starts.
