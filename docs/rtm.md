# Requirements Traceability Matrix (RTM)

Links each requirement (the GitHub issue's acceptance scenarios) to the test cases that prove it, and their latest result. This is the main RTM for Loobly.

**How to read it**
- **Test case ID:** `TC-<requirement>-<nn>`, e.g. `TC-EN04-06`. Automated tests carry the same ID at the start of their name, so a CI failure shows which requirement broke.
- **Type:** *Automated* runs in CI on every PR (Jest). *Manual* is done on the phone in Expo Go (or a development build) and dated.
- **Result:** ✅ passed · ⏳ not tested yet (reason given) · ❌ failing.
- **Check:** `scripts/__tests__/rtm.test.js` fails CI if an *Automated* test case here has no test with that ID (or a test uses an ID that isn't listed here).

**Updating it (every stage, before the PR)**
1. Add a section for the issue, one row per test case, with the scenario it proves.
2. Put the ID at the start of the matching automated test names.
3. Fill in manual results with the date after the phone test.

Techniques used are named in brackets: BVA = boundary value analysis, EP = equivalence partitioning, DT = decision table, ST = state transition.

---

## EN-01 — Project setup and CI (#1, done)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. App runs in Expo Go; folders match CLAUDE.md | TC-EN01-01 | Manual | Phone: app opens, 4 tabs, demo content gone; `app/ components/ lib/ db/` layout | ✅ 2026-12-23 |
| 2. Lint, type-check, tests (and audit) must pass before merging | TC-EN01-02 | Manual | GitHub: `check` is a required status check on `main`; PRs #35, #37, #39 merged only after it passed | ✅ 2026-12-23 |
| 2. Audit gate: an unreviewed high advisory fails CI | TC-EN01-03 | Automated | `scripts/__tests__/audit.test.js` | ✅ CI |
| 2. Audit gate: npm can't complete a scan (network error) → fails, never a silent pass | TC-EN01-04 | Automated | `scripts/__tests__/audit.test.js`; also run by hand with an unreachable registry → exit 2 | ✅ CI |
| 2. Audit gate: an allowlist entry missing its expiry date fails | TC-EN01-05 | Automated | `scripts/__tests__/audit.test.js` | ✅ CI |
| 2. Audit gate: an exception is allowed ON its expiry date and fails the day after (BVA) | TC-EN01-06 | Automated | `scripts/__tests__/audit.test.js` | ✅ CI |

## EN-02 — Theme tokens and core components (#2, done)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Every button and chip colour variant shown in Nunito | TC-EN02-01 | Manual | Phone: Today tab component gallery | ✅ 2026-12-23 |
| 1. Every button variant's text is readable (contrast ≥ 4.5:1) | TC-EN02-02 | Automated | `lib/__tests__/contrast.test.ts` (generated from `theme.ts`) | ✅ CI |
| 1. Every selected chip tone's text is readable (≥ 4.5:1) | TC-EN02-03 | Automated | `lib/__tests__/contrast.test.ts` | ✅ CI |
| 2. Pressed: moves down 3px, bottom border 5 → 2px (BVA: rest vs pressed) | TC-EN02-04 | Automated | `components/__tests__/ChunkyButton.test.tsx` | ✅ CI |
| 2. Pressed: total height unchanged, so nothing below moves | TC-EN02-05 | Automated | `components/__tests__/ChunkyButton.test.tsx` | ✅ CI |
| 2. Press feel on a real phone; content below doesn't jump | TC-EN02-06 | Manual | Phone: press and hold buttons in the gallery | ✅ 2026-12-23 |

## EN-03 — Tab navigation and modal screens (#3, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Tapping a tab opens it and highlights its icon (Medicines in berry) | TC-EN03-01 | Manual | Phone: tap all 4 tabs | ✅ 2026-12-23 |
| 2. A log screen's X closes it and saves nothing | TC-EN03-02 | Manual | Phone: open Log stool, tap X, check nothing was added | ⏳ Stage 3 (first modal) |

## EN-04 — Encrypted on-device database (#4, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Schema created once: migrations build the same tables as `db/schema.sql` and end on the latest version | TC-EN04-01 | Automated | `db/__tests__/schema.test.ts` (real SQLite in Node) | ✅ CI |
| 1. First launch: splash, then database ready on schema v1 with 0 entries | TC-EN04-02 | Manual | Phone: gallery Database card | ✅ 2026-12-24 |
| 1. Key is a 256-bit value in the format SQLCipher expects (64 hex characters) | TC-EN04-03 | Automated | `lib/__tests__/hex.test.ts` | ✅ CI |
| 2. Reopening the app keeps every entry | TC-EN04-04 | Manual | Phone: add fake data, swipe Expo Go away, reopen, same count | ✅ 2026-12-24 |
| 3. A copied database file can't be read without the key | TC-EN04-05 | Manual | Development build with `useSQLCipher`: copy `loobly.db` off the phone, open it in a SQLite tool without the key | ⏳ Needs a development build |
| Bristol type must be 1–7 (BVA: 0, 1, 7, 8) | TC-EN04-06 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |
| "Tried, nothing passed" has no Bristol type; a bowel movement must have one (DT) | TC-EN04-07 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |
| Undo = soft delete: hidden from counts, row kept | TC-EN04-08 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |
| Migrations refuse a gap in the list or a database newer than the app | TC-EN04-09 | Automated | `lib/__tests__/migrate.test.ts` | ✅ CI |
| Fake seed data follows every rule (passed/Bristol, no red flags, accepted by the database) | TC-EN04-10 | Automated | `lib/__tests__/seedStools.test.ts`, `db/__tests__/schema.test.ts` | ✅ CI |
| A release build without SQLCipher refuses to start and writes nothing (health data never stored unencrypted) | TC-EN04-11 | Automated | `db/__tests__/db.test.ts` | ✅ CI |
| 1. Key made once and saved in SecureStore; reused after; a damaged key throws and is never replaced (EP: missing / valid / damaged) | TC-EN04-12 | Automated | `db/__tests__/key.test.ts` | ✅ CI |
| 3. With SQLCipher, the key is applied before any other statement | TC-EN04-13 | Automated | `db/__tests__/db.test.ts` | ✅ CI |
| A failed migration rolls back and isn't recorded, so the next launch retries (ST: pending → failed → pending) | TC-EN04-14 | Automated | `db/__tests__/db.test.ts` | ✅ CI |

---

## Not yet traced

Other tests that support the components but don't map to an acceptance scenario on their own (e.g. Card, Chip, Mascot, ProgressBar rendering and accessibility, `progressFraction` clamping) run in CI without an ID. Give them one when a story's scenario depends on them.

Next up: **FR-01 Log a stool (#5)**, with TC-FR01-xx rows added in Stage 3.
