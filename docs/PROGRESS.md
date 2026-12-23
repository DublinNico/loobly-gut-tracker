# Loobly — progress

Read this at the start of every session.

## Stages

| # | Stage | Status |
|---|---|---|
| 0 | Foundations: theme tokens, Nunito, 4 tabs, Jest, this file | ✅ Done (2026-12-23) |
| 1 | Core components: ChunkyButton, Chip, Card, ProgressBar, Mascot (Gus) | ✅ Done (2026-12-23) |
| 2 | Database: `db/schema.sql`, `db/db.ts`, splash waits for DB | ⏳ Next |
| 3 | Log stool + Saved screen + Undo toast (soft delete) | ⏳ |
| 4 | Today timeline (edit/delete past entries) | ⏳ |
| 5+ | Meals & heartburn · check-in & water · streaks/XP/goals · medicines · insights · reminders · onboarding & intro · smoking/drinking · sounds · paywall | ⏳ |

The order after Stage 4 is a draft; we'll confirm each one in its briefing.

## Stage 1 — Core components (done 2026-12-23, EN-02 #2)

Tested on phone in Expo Go: gallery on Today, buttons press down 3px, chips toggle, bars fill, all Gus moods correct, tab bar pinned.

**Done**
- `components/`: ChunkyButton (7 variants, md/lg, icon, disabled), Chip (controlled, 5 tones, checkbox role), Card (plain or tappable), ProgressBar (screen-reader value), Mascot (Gus: happy, waving, cheering, thinking, onOlive).
- `theme.ts`: Gus colours, `chunky` press sizes, `buttonVariants` and `tones` lookup tables.
- `lib/progress.ts`: `progressFraction()` clamps to 0…1 (bad data → 0).
- Today tab is a temporary component gallery (replaced in Stage 4).
- Asset pack moved to `assets/svg`, `assets/png`, `assets/images/loobly`; README → `docs/artwork.md`.
- Installed `react-native-svg` 15.16.0; dev: `@testing-library/react-native` 14.1.1 + its required peer `test-renderer`.
- Tests: 90 (contrast incl. every button variant and chip tone, progress, 5 component suites, audit gate rules).
- Audit gate now `scripts/audit.js` + `audit-allowlist.json` (reason, expiry, issue per entry).

**Decisions**
- Gus is drawn from the original SVG artwork in code (not PNG) so he stays sharp and can be animated part by part.
- One viewBox (`-8 -22 120 124`) for every Gus mood so swapping moods doesn't shift him.
- Chips are controlled: the screen owns which chips are selected.
- Contrast tests for buttons and chips are generated from `theme.ts`, so new variants are checked automatically.
- Audit exception for two high `domutils` advisories via react-native-svg > css-select (SVG CSS parsing we never use; no compatible fix). Expires 2027-03-23; tracked in #38.
- RNTL 14: `render` and `fireEvent` are async (`await`).

**Left over**
- App icon, adaptive icon and splash from the asset pack are not wired into `app.json` yet (launch-screens stage, FR-26 #33; needs a development build to test).
- Tab bar still uses Material icons; the pack's own tab icons could replace them (Stage 4?).
- Wireframe clashes to settle later: cream background (use off-white), Today's 3+2 icon tiles (slop #14), "Type 1 · Hard lumps" dot separator.
- Haptics on button press: sounds-and-haptics stage.

**Next:** Stage 2 — database (`db/schema.sql`, `db/db.ts`, splash waits for the DB).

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
