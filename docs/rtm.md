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
| 2. A log screen's X closes it and saves nothing | TC-EN03-02 | Automated | `tests/integration/log-stool.test.tsx` (real screen + real SQLite) | ✅ CI |
| 2. On the phone: Log stool slides up as a modal; X and Android Back close it, count unchanged | TC-EN03-03 | Manual | Phone: Log tab → Log a stool → X; Database card count unchanged | ✅ 2026-12-24 |
| 2. Leaving with unsaved choices asks "Discard this log?": nothing picked closes at once; Keep editing keeps every choice; Discard closes and saves nothing; SAVE and TRIED, NOTHING PASSED never ask; an Undo pre-fill asks, even an undone "nothing passed" with no symptoms; X or Back during a save is ignored, and a failed save keeps the form and still asks (EP: empty / type only / symptom only / pre-filled / pre-filled but empty; DT: `leaveDecision`) | TC-EN03-04 | Automated | `lib/__tests__/stool.test.ts`, `components/__tests__/ConfirmDialog.test.tsx`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| 2. On the phone: X and Android Back with a type picked show the dialog; Keep editing / Discard work; Back over the dialog = Keep editing; dialog fits at 360 wide | TC-EN03-05 | Manual | Phone + browser at 360 wide | ✅ 2026-12-26 |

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

## EN-05 — Data quality: local days and honest insight counts (Stage 3b)

Rules: [`docs/data-model.md`](data-model.md). Meal and heartburn tables don't exist yet, so the insight rules are proven on the pure functions in `lib/insights/`.

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| Midnight: 23:59:59 and 00:00:00 local are different days; a window crossing midnight checks both days; SQL and JavaScript agree (BVA) | TC-EN05-01 | Automated | `lib/__tests__/localDay.test.ts`, `lib/__tests__/triggers.test.ts`, `db/__tests__/schema.test.ts` | ✅ CI |
| Time zones: each entry uses its own offset at `logged_at` (Dublin, New York, +5:30, +5:45, −12, +14; a backdated entry before the clocks-change gets 0); impossible offsets refused (BVA: −721, −720, 840, 900) | TC-EN05-02 | Automated | `lib/__tests__/localDay.test.ts`, `db/__tests__/schema.test.ts` | ✅ CI |
| Unlogged is not "no": a meal on a day with no heartburn log, or a stool with no meals in its window, is left out; "No heartburn" (severity 0) logs the day (EP) | TC-EN05-03 | Automated | `lib/__tests__/triggers.test.ts` | ✅ CI |
| Each tag is compared with the meals/stools without it, with both sample sizes; rate `null` when n = 0; enough data needs 5 per side (BVA: 4, 5) | TC-EN05-04 | Automated | `lib/__tests__/triggers.test.ts` | ✅ CI |
| Deleted (undone) meals, heartburn logs and stools change no stat | TC-EN05-05 | Automated | `lib/__tests__/triggers.test.ts`, `lib/__tests__/lastPoo.test.ts` | ✅ CI |
| Distinct stools: two stools after one meal count 2; one stool after two tagged meals counts once | TC-EN05-06 | Automated | `lib/__tests__/triggers.test.ts` | ✅ CI |
| "X days since your last logged poo": local day, `passed = 1` only, undone ignored, yesterday 23:50 = 1 day, none = null (SQL and JavaScript) | TC-EN05-07 | Automated | `lib/__tests__/lastPoo.test.ts`, `db/__tests__/schema.test.ts` | ✅ CI |
| Migration v2 keeps every v1 row (live, undone, nothing passed) with the offset NULL, and ends in the same shape as a fresh install | TC-EN05-08 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |
| Every table with `logged_at` has `id`, `utc_offset_min`, `created_at`, `updated_at`, `deleted_at` | TC-EN05-09 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |
| Phone: after reload, the Database card shows schema v2 with the same entry count; log a stool, Saved and Undo still work | TC-EN05-10 | Manual | Expo Go: Gallery tab, then Log | ✅ 2026-12-26 |

---

## FR-01 — Log a stool (#5, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| Bristol zones: 1–2 constipated, 3–4 healthy, 5 soft, 6–7 diarrhoea (BVA: 1, 2\|3, 4\|5, 5\|6, 7) | TC-FR01-01 | Automated | `lib/__tests__/bristol.test.ts` | ✅ CI |
| 1. Pick a type + SAVE → saved with the current time, Saved screen opens | TC-FR01-02 | Automated | `lib/__tests__/stool.test.ts`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| 2. No type picked → SAVE disabled (and refused by the form rules) | TC-FR01-03 | Automated | `lib/__tests__/stool.test.ts`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| Double-tapping SAVE saves one entry | TC-FR01-04 | Automated | `tests/integration/log-stool.test.tsx` | ✅ CI |
| 4. TRIED, NOTHING PASSED (with Straining) → `passed = 0`, no Bristol type, symptoms kept | TC-FR01-05 | Automated | `lib/__tests__/stool.test.ts`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| Saved message for each zone and "nothing passed": full sentences, no diagnosis words (EP) | TC-FR01-06 | Automated | `lib/__tests__/stool.test.ts` | ✅ CI |
| Each Bristol row is a radio button read as "Type N: label, zone", checked when picked | TC-FR01-07 | Automated | `components/__tests__/BristolOption.test.tsx` | ✅ CI |
| A saved entry reads back its SavedStool fields (id, passed, Bristol type, symptoms, undone or not), for passed and nothing-passed entries | TC-FR01-08 | Automated | `db/__tests__/schema.test.ts` (real SQLite) | ✅ CI |
| Saved opened without a usable id (missing, empty, repeated) or with an id that isn't a live entry (unknown, already undone) goes back to the tabs, changes nothing and never offers Undo (EP; each case checked on the real screen) | TC-FR01-10 | Automated | `lib/__tests__/params.test.ts`, `db/__tests__/schema.test.ts`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| 1–4 on the phone: save, nothing passed, SAVE visible without scrolling at 412×892 and 360×780 | TC-FR01-09 | Manual | Phone + browser at 360 wide (see `docs/PROGRESS.md` Stage 3 test steps) | ✅ 2026-12-24 |

## FR-02 — Log a meal with food tags (#6, done)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Pick a meal type (pick one) and tags, SAVE MEAL saves the meal and its tags; SAVE MEAL off until a type is picked; description trimmed, blank = NULL, capped at 200; an unknown type or the same tag twice is refused; a double tap saves once; a failed save rolls back meal AND tags and keeps the form (EP: type / tags / description; BVA: description length) | TC-FR02-01 | Automated | `lib/__tests__/meal.test.ts`, `db/__tests__/schema.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |
| Migration v3 keeps every stool row (live and undone) and ends in the same shape as a fresh install | TC-FR02-02 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |
| 3. "Lay down within 3 hours after" (and "Large meal") sit under "Anything else about this meal?", apart from the food and drink tags, and are saved as tags Insights can count | TC-FR02-03 | Automated | `lib/__tests__/meal.test.ts`, `db/__tests__/schema.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |
| Saved after a meal: "Lunch saved." with a full sentence, Gus cheering, no GP card; Undo reopens Log meal pre-filled (with Try again if that read fails); Edit shows no form while loading and "Couldn't load this meal." with Try again if the read fails | TC-FR02-04 | Automated | `tests/integration/log-meal.test.tsx` | ✅ CI |
| 1. On the phone: log Lunch with tags, Saved, Undo, log again; it shows on Today; edit, delete; SAVE MEAL visible without scrolling at 412×892 and 360×780, tags wrap, the keyboard doesn't hide SAVE MEAL | TC-FR02-05 | Manual | Phone | ✅ 2026-12-27 |

| 2. Save as a favourite (toggle shown once there's a description, which becomes the name; saved with the meal in one transaction; the same name (any case) and type again updates it, a different type is a separate favourite); "Your favourites" shows live favourites, most recently used first, at most 3; Remove asks first and never changes past meals (the meal can then show under Recent meals, if it's eligible and among the 3 most recent); migration v4 keeps every meal; a failed read shows "Couldn't load your past meals." with Try again and the form still works; edit mode shows no lists | TC-FR02-06 | Automated | `db/__tests__/favourites.test.ts`, `db/__tests__/schema.test.ts`, `lib/__tests__/meal.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |
| 2. One tap logs a favourite as a new meal (type, tags and name copied; moves to the top) and opens Saved, whose Undo pre-fills it; a double tap logs once; a removed favourite logs nothing; a failure part-way saves nothing | TC-FR02-07 | Automated | `db/__tests__/favourites.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |
| 2. Recent meals: the newest of each different meal logged with a description (same name in any case, type and tags = one), not undone, not already a favourite (same name and type), at most 3, newest first; LOG IT logs it again as a new meal and opens Saved; "Save as favourite" moves it into Your favourites; a meal with no description isn't offered; a meal or favourite gone meanwhile says so and saves nothing; failures say so; while a list change runs, LOG IT, the links and SAVE MEAL are locked; lists stay on screen while they reload | TC-FR02-09 | Automated | `db/__tests__/favourites.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |
| 2. On the phone: log a meal with a description, reopen Log meal and find it under Recent meals; LOG IT logs it again (Saved, then Today); Save as favourite moves it to Your favourites; Remove moves it back; SAVE MEAL still visible without scrolling at 412×892 and 360×780 | TC-FR02-08 | Manual | Phone | ✅ 2026-12-29 |

Hiding tags by diet comes with onboarding.

---

## FR-03 — Log heartburn or reflux (or none) (#7, done)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Pick a severity 1–5 (pick one; Mild, Annoying, Uncomfortable, Bad, Severe) and any tags (what you felt, when it started, what helped), SAVE saves the entry and its tags in one transaction; SAVE off until a severity is picked, with a hint; "Nothing helped" and the other helps exclude each other; a double tap saves once; a failed save rolls back and keeps the form; severity outside 0–5 or the same tag twice is refused (BVA: −1, 0, 5, 6) | TC-FR03-01 | Automated | `lib/__tests__/reflux.test.ts`, `db/__tests__/reflux.test.ts`, `db/__tests__/schema.test.ts`, `tests/integration/log-reflux.test.tsx` | ✅ CI |
| 2. NO HEARTBURN saves severity 0 with no tags (never stored, even if passed in); with choices picked it asks first ("Save no heartburn instead?"), Keep editing keeps them; 0 counts as a logged day but not an episode; Gus cheers only for this | TC-FR03-02 | Automated | `lib/__tests__/reflux.test.ts`, `db/__tests__/reflux.test.ts`, `db/__tests__/schema.test.ts`, `tests/integration/log-reflux.test.tsx` | ✅ CI |
| 3. Trouble swallowing or Vomiting → "Contact your GP soon" card on the form as soon as it's ticked (new and edit; gone when unticked) and on Saved (DT: swallowing × vomiting), calm Gus; the card still shows if reading the entry back fails; Today shows it while today's entry has it | TC-FR03-03 | Automated | `lib/__tests__/reflux.test.ts`, `tests/integration/log-reflux.test.tsx` | ✅ CI |
| 4. The chest-pain 112/999 line is always on the screen: under "When did it start?" in the form, and under the message while an edit loads, when it fails and when the entry is gone | TC-FR03-04 | Automated | `lib/__tests__/reflux.test.ts`, `tests/integration/log-reflux.test.tsx` | ✅ CI |
| On the phone: log severity 3 with two tags; NO HEARTBURN; Vomiting → GP card, no cheering Gus; Undo, Edit and Delete on Today; SAVE visible without scrolling at 412×892 and 360×780; the chest-pain line under "When did it start?" | TC-FR03-05 | Manual | Phone (Expo Go) | ✅ 2026-12-29 |
| Migration v5 adds `reflux_log` + `reflux_tag` and keeps every stool, meal and favourite | TC-FR03-06 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |

Undo, Edit and Delete for heartburn are covered by TC-FR06-01/03/04 in `tests/integration/log-reflux.test.tsx` and `db/__tests__/reflux.test.ts`; Today's heartburn rows by TC-FR12-01. Food triggers stay on Log meal (FR-02 Scenario 3); Insights links them to heartburn in the 3 hours after a meal.

---

## FR-06 — Undo and edit entries (#10, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Undo soft-deletes the entry (row kept, hidden from counts) and reopens Log stool pre-filled; a second tap does nothing; a late pre-fill never overwrites the user's taps; once Undo starts, CONTINUE is disabled and Back is held until it finishes; a failed Undo stays on Saved with its error; the pre-fill only copies an undone entry (never a live one, so no duplicates) | TC-FR06-01 | Automated | `tests/integration/log-stool.test.tsx`, `db/__tests__/schema.test.ts` | ✅ CI |
| 1. On the phone: Undo from Saved, count goes back down, form shows the same choices | TC-FR06-02 | Manual | Phone: Database card count before/after | ✅ 2026-12-24 |

| 2. Edit from the Today timeline: the form loads that live entry; SAVE updates it in place (same time and offset, no new row) and goes back to Today without the Saved screen; switching to "nothing passed" clears the type; closing unchanged leaves straight away, after a change it asks; an undone or unknown entry can't be edited, also if it's undone while the form is open (EP: live / undone / unknown; ST: loading → ready / missing) | TC-FR06-03 | Automated | `tests/integration/today.test.tsx`, `db/__tests__/schema.test.ts`, `lib/__tests__/today.test.ts` | ✅ CI |
| Delete from the Today timeline: "Delete this entry?" → Keep it changes nothing; Delete soft-deletes (row kept) and the entry leaves the list | TC-FR06-04 | Automated | `tests/integration/today.test.tsx` | ✅ CI |
| 2. On the phone: log, edit to Type 6, delete; the Database card count follows | TC-FR06-05 | Manual | Phone (Today, then Gallery) | ✅ 2026-12-26 |

Scenario 1's "XP or streak removed" is traced when streaks and XP exist. The 5-second Undo toast comes with the first quick log (+ Water).

## FR-17 — Red-flag GP cards (#21, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Blood or black stool → "Worth a chat with your GP" card on Saved, calm heading (DT: blood × black); the card still shows if reading the entry back fails (Log stool passes the red flag along), and Gus never cheers while the result is unknown | TC-FR17-01 | Automated | `lib/__tests__/stool.test.ts`, `components/__tests__/GpCard.test.tsx`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| 1. On the phone: tick Blood, save, card shows, no cheering Gus, no sound | TC-FR17-02 | Manual | Phone | ✅ 2026-12-24 |

Today also shows the GP card while any of today's entries has blood or black (so it still shows after an edit adds one): covered by TC-FR17-01 in `tests/integration/today.test.tsx`; `tests/integration/log-meal.test.tsx` checks the card still shows when today's meals fail to load.

Scenarios 2 (diarrhoea 3 days) and 3 (heartburn 3+ weeks) come with Today's and Insights' pattern checks.

---

## FR-12 — Today dashboard (#16, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Today opens first and shows Gus with a full sentence from today's count, LOG A STOOL, and today's live entries on the LOCAL day, newest first (EP: none / some / undone / other days / other time zone; BVA: midnight); a failed read offers Try again | TC-FR12-01 | Automated | `tests/integration/today.test.tsx`, `lib/__tests__/today.test.ts`, `db/__tests__/schema.test.ts` | ✅ CI |
| 2. Log something, come back: the list and sentence are updated (reload on focus) | TC-FR12-02 | Manual | Phone | ✅ 2026-12-26 |
| Layout: tab bar stays pinned, list scrolls, no overflow at 412×892 and 360×780; Accessibility Scanner clean; TalkBack reads each row and its Edit/Delete as one sentence | TC-FR12-03 | Manual | Phone (Accessibility Scanner, TalkBack) | ✅ 2026-12-26 (layout); Scanner and TalkBack need a development build |

Streak, XP, water and daily goals (the rest of Scenario 1) are traced with FR-13 and FR-05.

---

## Not yet traced

Other tests that support the components but don't map to an acceptance scenario on their own (e.g. Card, Chip, Mascot, ProgressBar rendering and accessibility, `progressFraction` clamping) run in CI without an ID. Give them one when a story's scenario depends on them.

Next up: **Stage 7: check-in and water** (to confirm in its briefing).
