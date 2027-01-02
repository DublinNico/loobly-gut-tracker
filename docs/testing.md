# Testing

Full approach: see the Test Strategy document (kept outside the repo). This page is how to run things.

## Levels

| Level | Tool | Where | When |
|---|---|---|---|
| Unit | Jest (jest-expo) | `lib/__tests__/` (pure logic), `scripts/__tests__/` (audit gate, RTM check) | Every commit (CI) |
| Database | Jest + Node's built-in SQLite (`node:sqlite`) | `db/__tests__/` — runs our real schema and queries | Every commit (CI) |
| Component | React Native Testing Library | `components/__tests__/` | Every commit (CI) |
| End-to-end | Maestro | `.maestro/*.yaml` | Before each release, on a real phone |
| Exploratory | Manual, charter-based | Notes in sprint folder | Each sprint |
| Acceptance | Given/When/Then from the issue | Phone | Before closing a story |

## Test types: where each is covered

| Type | Status | Where / how |
|---|---|---|
| White box | ✅ | Unit tests written against the code's internals; coverage floor ≥ 90% on `lib/` and `db/` (CI); mutation checks when adding a safety test (break the code on purpose, confirm the test fails) |
| Black box | ✅ | Tests that check inputs against expected outputs using BVA, equivalence partitioning, decision tables, state transition (see Techniques); phone acceptance tests |
| Integration | 🟡 | `db/__tests__/schema.test.ts` runs real migrations + queries in real SQLite. **To add (Stage 3):** a screen saving to an in-memory database (Log stool → SAVE → row exists → Undo → soft-deleted) |
| System | 🟡 | Manual on the phone each stage. **To add (development-build stage):** Maestro end-to-end flows, starting with `log-stool-undo.yaml` |
| Acceptance | ✅ | Each issue's Given/When/Then tested on the phone, dated in [`rtm.md`](rtm.md) |
| Regression | ✅ | CI reruns every test + type-check + lint + audit on every PR and push; `main` can't merge without it. Visual (screenshot) regression: not yet |
| Performance | ❌ | **To add (Stage 4):** ~5 years of fake data (~5,000 entries); Today's queries stay fast (< 50 ms in Node's SQLite) and splash time doesn't grow |
| Internationalisation | ✅ | Times are stored in UTC; local days, midnight and the Irish clock changes are tested (`lib/__tests__/localDay.test.ts`). `lib/__tests__/i18n.test.ts` fails if a text is missing in Irish or English, if words are written straight into the code, or if a safety text isn't on the approval list; it also checks the Irish plurals. `tests/integration/irish-screens.test.tsx` opens every screen in Irish and fails on any English word, and checks longer Irish words at 320–412 dp with large text. Irish wording itself is checked by a fluent speaker ([`translations.md`](translations.md)) |
| Privacy boundary | ❌ | **To add (accounts stage):** a test that fails if `community/` imports log code, so no log data can be sent; row-level security tests for every table |
| Ad hoc / exploratory | 🟡 | Informal so far. **To add (from Stage 3):** one short charter per stage (e.g. "try to break Undo"), findings noted in `docs/exploratory/` |

## Run

```bash
npm test                 # all unit and component tests
npm test -- --watch      # while coding
npm test -- --coverage   # coverage report in coverage/; CI fails if lib/ or db/ drop below 90%
npx tsc --noEmit         # type-check
maestro test .maestro/   # end-to-end (phone connected, app installed)
```

## Techniques used

- **Boundary value analysis:** Bristol 1/2/3/4/5/6/7 zones, heartburn severity 0–5, sleep 0–24h in 0.5 steps
- **Decision tables:** red-flag rules, reminder quiet hours (medicines excepted)
- **State transition:** medicine dose (due → taken / skipped → undone)
- **Equivalence partitioning:** onboarding answers, age gate (under 16 / 16+)

## Test data

In development, the gallery's **Add 14 days of fake data** button runs `seedDevData()` (`db/seed.ts`). It refuses to run in release builds and never sets red flags. Never use real health data in tests, screenshots or issues.

## Naming

- Test cases: `TC-<req>-<nn>`, e.g. `TC-FR04-02`, listed in [`rtm.md`](rtm.md) (the traceability matrix). Automated tests start their name with the ID; `scripts/__tests__/rtm.test.js` checks the two match.
- Maestro flows: `<feature>-<scenario>.yaml`, e.g. `log-stool-undo.yaml`
