# Contributing and workflow

Loobly is built in two-week sprints using GitHub Issues, Projects and Milestones.

## Backlog and sprints

- Every piece of work is an **Issue**: a user story (`type: story`) or a bug (`type: bug`).
- Stories need a requirement ID (e.g. `FR-04`), acceptance criteria (Given/When/Then) and a MoSCoW label before they're **Ready** — see [Definition of Ready](docs/definition-of-ready.md).
- Each sprint is a **Milestone** (`Sprint 1`, `Sprint 2`…). Sprint planning = move Ready issues into the milestone.
- The **Loobly board** (GitHub Projects) has columns: Backlog → Ready → In progress → Review → Done.

## Branches

- `main` is protected and always releasable. No direct pushes.
- One branch per issue: `feature/FR-04-log-stool`, `fix/123-streak-midnight`, `docs/…`, `test/…`, `chore/…`.
- Keep branches short-lived (a few days at most).

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(stool): add Bristol type picker (#12)
fix(streak): count entries at midnight in local time (#31)
test(insights): cover food tags with < 5 meals
docs(adr): record no-accounts decision
```

## Pull requests

- Open a PR into `main`, link the issue (`Closes #12`), fill in the template.
- CI (`.github/workflows/ci.yml`) runs a dependency audit, lint, type-check and tests on every PR. The `check` job is required: a PR can't be merged into `main` until it's green.
- CodeRabbit reviews every PR using `.coderabbit.yaml` (Loobly's safety, data, accessibility and design rules). Every conversation must be resolved before merging: fix it, or reply with the reason it doesn't apply.
- Tick the [Definition of Done](docs/definition-of-done.md) checklist, then squash-merge.

### When the audit fails

CI runs `npm run audit:ci` (`scripts/audit.js`): it fails on high or critical advisories in packages the app depends on, except reviewed entries in `audit-allowlist.json`.

1. Run `npm audit --omit=dev` locally to see the package and advisory.
2. If a non-breaking fix exists, run `npm audit fix` (never `--force`) and check lint, type-check, tests and `npx expo-doctor`.
3. If the only fix changes the Expo SDK or a core package, wait for the Expo patch and update with `npx expo install --fix`, or merge the Dependabot security PR once CI is green.
4. If the advisory doesn't affect Loobly and has no compatible fix, add it to `audit-allowlist.json` with the advisory ID, package, reason, date added, an expiry date (about 3 months out) and a GitHub issue to remove it. Expired entries fail CI on purpose. Never lower the audit level just to get a green build.

## Releases

1. Move the `[Unreleased]` items in `CHANGELOG.md` under a new heading, e.g. `## [0.1.0] - 2026-12-13`, and commit via a PR.
2. Tag the merge commit on `main` and push the tag:
   ```bash
   git checkout main && git pull
   git tag -a v0.1.0 -m "v0.1.0"
   git push origin v0.1.0
   ```
3. On GitHub: **Releases → Draft a new release**, pick the tag, paste the CHANGELOG section as the notes.
4. Build with EAS and upload to the Play Console testing track.

Versioning: `0.x.y` until the first public release. Bump **minor** for new features, **patch** for fixes only.

## Never commit

Secrets, keys, keystores, `.env` files, or real health data. Seed data must be fake.
