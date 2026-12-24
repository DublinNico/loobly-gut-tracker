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
