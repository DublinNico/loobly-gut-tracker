# Loobly — progress

Read this at the start of every session.

## Stages

| # | Stage | Status |
|---|---|---|
| 0 | Foundations: theme tokens, Nunito, 4 tabs, Jest, this file | ✅ Done (2026-12-23) |
| 1 | Core components: ChunkyButton, Chip, Card, ProgressBar, Mascot (Gus) | ⏳ Next |
| 2 | Database: `db/schema.sql`, `db/db.ts`, splash waits for DB | ⏳ |
| 3 | Log stool + Saved screen + Undo toast (soft delete) | ⏳ |
| 4 | Today timeline (edit/delete past entries) | ⏳ |
| 5+ | Meals & heartburn · check-in & water · streaks/XP/goals · medicines · insights · reminders · onboarding & intro · smoking/drinking · sounds · paywall | ⏳ |

The order after Stage 4 is a draft; we'll confirm each one in its briefing.

## Stage 0 — Foundations (done 2026-12-23)

Tested on phone in Expo Go: Nunito loads, 4 tabs switch, olive/berry active colours, stays light in dark mode.

**Done**
- Updated Expo SDK 58 packages to their latest patch versions (`npx expo install --fix`).
- Installed `@expo-google-fonts/nunito`; dev: `jest`, `jest-expo`, `@types/jest`. `npx expo lint` also installed `eslint` + `eslint-config-expo` and created `eslint.config.js`.
- `theme.ts`: all Bean pantry colours, radii, spacing, fonts, touch target.
- `lib/contrast.ts` + tests: every allowed text-on-colour pair checked ≥ 4.5:1 (38 tests pass).
- `components/AppText.tsx` (Nunito text) and `components/ScreenPlaceholder.tsx` (temporary tab body).
- Tabs: Today, Log, Medicines (berry when active), Insights. Template screens, modal and SpaceMono removed.
- `app.json`: name "Loobly", light mode only.

**Decisions**
- App is light mode only for now (palette is light-only).
- Tab icons use `expo-symbols` (Material Symbols on Android): today, edit_note, medication, insights.
- Tests import `describe/it/expect` from `@jest/globals` (TypeScript 6 doesn't load Jest's global types by itself).
- Adding a new text/background pair to the UI means adding a row to `lib/__tests__/contrast.test.ts`.

**CI and Dependabot (EN-01, issue #1)**
- `.github/workflows/ci.yml`: job `check` runs `npm ci`, `npx expo lint`, `npx tsc --noEmit`, `npm test` on every PR and push to `main` (Node from `.nvmrc` = 24).
- `check` is a required status check on `main`; `main` also requires linear history, so PRs are squash-merged.
- `.github/dependabot.yml`: weekly GitHub Actions updates; npm security fixes only (routine npm bumps off because they can break Expo SDK compatibility; use `npx expo install --fix`).
- Dependabot alerts and security updates turned on in repo settings.
- Review every Dependabot PR together before merging.

**Audit gate and CodeRabbit rules (follow-up to #1)**
- CI step `npm audit --audit-level=high --omit=dev` before lint. `npm audit fix` updated cross-spawn 7.0.6 → 7.1.2 (critical, Windows build tooling) and babel-plugin-istanbul 8.0.0 → 8.0.2 (dev). 3 moderate advisories remain (minimatch via Expo; only fix would downgrade to SDK 52), below the gate.
- `.coderabbit.yaml`: profile `assertive`, en-GB, per-folder rules for safety wording, soft delete, no network calls, accessibility, theme tokens, design principles and "AI slop" patterns.
- CLAUDE.md: new "Design principles" section (design laws + slop rules); keep it in sync with `.coderabbit.yaml`.
- CONTRIBUTING.md: "When the audit fails" steps; resolve every CodeRabbit conversation.

**Left over**
- Native splash is still the Expo default (olive + Gus comes with the launch/intro stage).
- Android adaptive icon background is still the template blue.

**Next:** Stage 1 — core components.
