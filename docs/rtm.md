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
| 1. Every text and background pair is readable in light and in dark (≥ 4.5:1) | TC-EN02-02 | Automated | `lib/__tests__/contrast.test.ts` (generated from `theme.ts`) | ⏳ CI |
| 1. Icons, outlines of a selected item and drawings stand out from their background in both modes (≥ 3:1) | TC-EN02-03 | Automated | `lib/__tests__/contrast.test.ts` | ⏳ CI |
| 2. Pressed: a different shade only; the button doesn't move or change size | TC-EN02-04 | Automated | `components/__tests__/PillButton.test.tsx` | ⏳ CI |
| Big buttons are 64 high, smaller ones 44, all with round ends | TC-EN02-07 | Automated | `components/__tests__/PillButton.test.tsx` | ⏳ CI |
| Appearance: Light, Dark or Match my phone (the default); applied straight away, saved on the phone, the phone's own clock and keyboard follow; changes live with the phone on Match my phone; screens stay open so a form keeps its answers; an unreadable choice means Match my phone; a failed save says so | TC-EN02-08 | Automated | `lib/__tests__/redesign.test.ts`, `tests/integration/appearance.test.tsx` | ⏳ CI |
| The light/dark switch on Today: follows the phone until the first tap, then keeps the choice; says so if it can't be saved | TC-EN02-10 | Automated | `tests/integration/appearance.test.tsx` | ⏳ CI |
| The layout sums: seven stool tiles never narrower than a finger (BVA per phone width), a drawing gives way on a short phone down to its smallest size, and the biggest font sizes step down with a very large font but never below normal; a month name never breaks, a chosen day's ring never touches the next day, its number never splits, Saved's week circles never touch, mood names and the names in the log never break, and a warning card is scrolled to whole, or from its top | TC-EN02-11 | Automated | `lib/__tests__/redesign.test.ts` | ⏳ CI |
| On the phone: every screen in light and in dark, and switching between them with the switch on Today | TC-EN02-09 | Manual | Phone (Expo Go) | ⏳ |
| 2. Press feel on a real phone; content below doesn't jump | TC-EN02-06 | Manual | Phone: press and hold buttons in the gallery | ✅ 2026-12-23 |

## EN-03 — Tab navigation and modal screens (#3, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Tapping a tab opens it and highlights its icon (each in its own colour) | TC-EN03-01 | Manual | Phone: tap all 4 tabs | ✅ 2026-12-23 |
| 2. A log screen's X closes it and saves nothing | TC-EN03-02 | Automated | `tests/integration/log-stool.test.tsx` (real screen + real SQLite) | ✅ CI |
| 2. On the phone: Log stool slides up as a modal; X and Android Back close it, count unchanged | TC-EN03-03 | Manual | Phone: Log tab → Log a stool → X; Database card count unchanged | ✅ 2026-12-24 |
| 2. Leaving with unsaved choices asks "Discard this log?": nothing picked closes at once; Keep editing keeps every choice; Discard closes and saves nothing; Save and Nothing passed never ask; an Undo pre-fill asks, even an undone "nothing passed" with no symptoms; X or Back during a save is ignored, and a failed save keeps the form and still asks (EP: empty / type only / symptom only / pre-filled / pre-filled but empty; DT: `leaveDecision`) | TC-EN03-04 | Automated | `lib/__tests__/stool.test.ts`, `components/__tests__/ConfirmDialog.test.tsx`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| 2. On the phone: X and Android Back with a type picked show the dialog; Keep editing / Discard work; Back over the dialog = Keep editing; dialog fits at 360 wide | TC-EN03-05 | Manual | Phone + browser at 360 wide | ✅ 2026-12-26 |
| The bottom menu: four tabs, each an icon with its name under it; when the names don't fit (large font) only icons show, still named for TalkBack; only the open tab is bolder, in the open colour | TC-EN03-06 | Automated | `tests/integration/tabs.test.tsx`, `lib/__tests__/redesign.test.ts` | ⏳ CI |
| The bottom menu is flat and keeps room for the phone's own buttons under the tabs (BVA: 0, 24 and 48 dp) | TC-EN03-07 | Automated | `tests/integration/tabs.test.tsx` | ⏳ CI |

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
| Deleted (undone) meals, heartburn logs and stools change no stat | TC-EN05-05 | Automated | `lib/__tests__/triggers.test.ts` | ✅ CI |
| Distinct stools: two stools after one meal count 2; one stool after two tagged meals counts once | TC-EN05-06 | Automated | `lib/__tests__/triggers.test.ts` | ✅ CI |
| A meal with no food/drink tag (no tags, or only Large meal / Lay down) is unknown: left out of heartburn comparisons, and a stool with only untagged meals in its window is left out; "None of these" counts as a known meal but is never a tag row (#56) | TC-EN05-11 | Automated | `lib/__tests__/triggers.test.ts` | ✅ CI |
| Migration v2 keeps every v1 row (live, undone, nothing passed) with the offset NULL, and ends in the same shape as a fresh install | TC-EN05-08 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |
| Every table with `logged_at` has `id`, `utc_offset_min`, `created_at`, `updated_at`, `deleted_at` | TC-EN05-09 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |
| Phone: after reload, the Database card shows schema v2 with the same entry count; log a stool, Saved and Undo still work | TC-EN05-10 | Manual | Expo Go: Gallery tab, then Log | ✅ 2026-12-26 |

---

## FR-01 — Log a stool (#5, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| Bristol zones: 1–2 constipated, 3–4 healthy, 5 soft, 6–7 diarrhoea (BVA: 1, 2\|3, 4\|5, 5\|6, 7) | TC-FR01-01 | Automated | `lib/__tests__/bristol.test.ts` | ✅ CI |
| 1. Pick a type + Save → saved with the current time, Saved screen opens | TC-FR01-02 | Automated | `lib/__tests__/stool.test.ts`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| 2. No type picked → Save disabled (and refused by the form rules); tapping it scrolls to the types | TC-FR01-03 | Automated | `lib/__tests__/stool.test.ts`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| Double-tapping Save saves one entry | TC-FR01-04 | Automated | `tests/integration/log-stool.test.tsx` | ✅ CI |
| 4. Nothing passed (with Straining) → `passed = 0`, no Bristol type, symptoms kept | TC-FR01-05 | Automated | `lib/__tests__/stool.test.ts`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| Saved message for each zone and "nothing passed": full sentences, no diagnosis words (EP) | TC-FR01-06 | Automated | `lib/__tests__/stool.test.ts` | ✅ CI |
| Each Bristol tile is a radio button read as "Type N: name, zone", checked when picked | TC-FR01-07 | Automated | `components/__tests__/BristolOption.test.tsx` | ⏳ CI |
| A saved entry reads back its SavedStool fields (id, passed, Bristol type, symptoms, undone or not), for passed and nothing-passed entries | TC-FR01-08 | Automated | `db/__tests__/schema.test.ts` (real SQLite) | ✅ CI |
| Saved opened without a usable id (missing, empty, repeated) or with an id that isn't a live entry (unknown, already undone) goes back to the tabs, changes nothing and never offers Undo (EP; each case checked on the real screen) | TC-FR01-10 | Automated | `lib/__tests__/params.test.ts`, `db/__tests__/schema.test.ts`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| Log stool opens with nothing picked and asks "Which is closest?"; a tap shows that type's drawing, name and range large | TC-FR01-11 | Automated | `tests/integration/log-stool.test.tsx` | ⏳ CI |
| 1–4 on the phone: save, nothing passed, Save visible without scrolling at 412×892 and 360×780 | TC-FR01-09 | Manual | Phone + browser at 360 wide (see `docs/PROGRESS.md` Stage 3 test steps) | ✅ 2026-12-24 |

## FR-02 — Log a meal with food tags (#6, done)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Pick a meal type (pick one) and tags, Save meal saves the meal and its tags; Save meal off until a type is picked; description trimmed, blank = NULL, capped at 200; an unknown type or the same tag twice is refused; a double tap saves once; a failed save rolls back meal AND tags and keeps the form (EP: type / tags / description; BVA: description length) | TC-FR02-01 | Automated | `lib/__tests__/meal.test.ts`, `db/__tests__/schema.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |
| Migration v3 keeps every stool row (live and undone) and ends in the same shape as a fresh install | TC-FR02-02 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |
| 3. "Lay down within 3 hours after" (and "Large meal") sit under "Anything else about this meal?", apart from the food and drink tags, and are saved as tags Insights can count | TC-FR02-03 | Automated | `lib/__tests__/meal.test.ts`, `db/__tests__/schema.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |
| Saved after a meal: "Lunch saved." with a full sentence, Gus cheering, no GP card; Undo reopens Log meal pre-filled (with Try again if that read fails); Edit shows no form while loading and "Couldn't load this meal." with Try again if the read fails | TC-FR02-04 | Automated | `tests/integration/log-meal.test.tsx` | ✅ CI |
| 1. On the phone: log Lunch with tags, Saved, Undo, log again; it shows on Today; edit, delete; Save meal visible without scrolling at 412×892 and 360×780, tags wrap, the keyboard doesn't hide Save meal | TC-FR02-05 | Manual | Phone | ✅ 2026-12-27 |

| 2. Save as a favourite (toggle shown once there's a description, which becomes the name; saved with the meal in one transaction; the same name (any case) and type again updates it, a different type is a separate favourite); "Your favourites" shows live favourites, most recently used first, at most 3; Remove asks first and never changes past meals (the meal can then show under Recent meals, if it's eligible and among the 3 most recent); migration v4 keeps every meal; a failed read shows "Couldn't load your past meals." with Try again and the form still works; edit mode shows no lists | TC-FR02-06 | Automated | `db/__tests__/favourites.test.ts`, `db/__tests__/schema.test.ts`, `lib/__tests__/meal.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |
| 2. One tap logs a favourite as a new meal (type, tags and name copied; moves to the top) and opens Saved, whose Undo pre-fills it; a double tap logs once; a removed favourite logs nothing; a failure part-way saves nothing | TC-FR02-07 | Automated | `db/__tests__/favourites.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |
| 2. Recent meals: the newest of each different meal logged with a description (same name in any case, type and tags = one), not undone, not already a favourite (same name and type), at most 3, newest first; Log it logs it again as a new meal and opens Saved; "Save as favourite" moves it into Your favourites; a meal with no description isn't offered; a meal or favourite gone meanwhile says so and saves nothing; failures say so; while a list change runs, Log it, the links and Save meal are locked; lists stay on screen while they reload | TC-FR02-09 | Automated | `db/__tests__/favourites.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |
| 2. On the phone: log a meal with a description, reopen Log meal and find it under Recent meals; Log it logs it again (Saved, then Today); Save as favourite moves it to Your favourites; Remove moves it back; Save meal still visible without scrolling at 412×892 and 360×780 | TC-FR02-08 | Manual | Phone | ✅ 2026-12-29 |
| 1. A meal needs its contents (#56): type only, a description only, or only Large meal / Lay down can't save; a food/drink tag or None of these can; None of these and the food tags rule each other out (EP) | TC-FR02-10 | Automated | `lib/__tests__/meal.test.ts` | ✅ CI |
| 1. On Log meal: "Dinner" alone keeps Save meal off (no hint line: removed 2026-12-31); a description or Large meal alone doesn't turn it on; tapping it saves nothing and scrolls to what's missing: the meal types, then the food tags (TalkBack still hears it as disabled) | TC-FR02-11 | Automated | `tests/integration/log-meal.test.tsx`, `components/__tests__/PillButton.test.tsx` | ✅ CI |
| 1. On the phone: Dinner + Save saves nothing and scrolls to the tags; Dinner + a description still can't save; Dinner + Gluten saves; Dinner + None of these saves; Save visible without scrolling at 360 wide | TC-FR02-12 | Manual | Phone (Expo Go) | ✅ 2026-12-31 |
| 1. Old favourites and recent meals with no food tag (saved before #56): Log it fills the form and scrolls to the tags, nothing saved until a tag is ticked; one shared contents check (Save meal, Log it, Insights); "None of these" reads "Nothing listed" away from the form | TC-FR02-13 | Automated | `lib/__tests__/meal.test.ts`, `tests/integration/log-meal.test.tsx` | ✅ CI |

Hiding tags by diet comes with onboarding.

---

## FR-03 — Log heartburn or reflux (or none) (#7, done)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Pick a severity 1–5 (pick one; Mild, Annoying, Uncomfortable, Bad, Severe) and any tags (what you felt, when it started, what helped), Save saves the entry and its tags in one transaction; Save off until a severity is picked (no hint line: removed 2026-12-30); "Nothing helped" and the other helps exclude each other; a double tap saves once; a failed save rolls back and keeps the form; severity outside 0–5 or the same tag twice is refused (BVA: −1, 0, 5, 6) | TC-FR03-01 | Automated | `lib/__tests__/reflux.test.ts`, `db/__tests__/reflux.test.ts`, `db/__tests__/schema.test.ts`, `tests/integration/log-reflux.test.tsx` | ✅ CI |
| 2. No heartburn saves severity 0 with no tags (never stored, even if passed in); with choices picked it asks first ("Save no heartburn instead?"), Keep editing keeps them; 0 counts as a logged day but not an episode; Gus cheers only for this | TC-FR03-02 | Automated | `lib/__tests__/reflux.test.ts`, `db/__tests__/reflux.test.ts`, `db/__tests__/schema.test.ts`, `tests/integration/log-reflux.test.tsx` | ✅ CI |
| 3. Trouble swallowing or Vomiting → "Contact your GP soon" card on the form as soon as it's ticked (new and edit; gone when unticked) and on Saved (DT: swallowing × vomiting), calm Gus; the card still shows if reading the entry back fails; Today shows no card, only a hazard triangle on that entry (TalkBack reads the GP sentence) | TC-FR03-03 | Automated | `lib/__tests__/reflux.test.ts`, `tests/integration/log-reflux.test.tsx` | ✅ CI |
| 4. Chest pain is an option under "What did you feel?"; ticking it (and only then) shows when to call 112 or 999, on the form and on Saved, before any GP card, also if the entry can't be read back or "No heartburn" is tapped next; the form scrolls to the card; calm Gus, no XP; Today shows the hazard triangle (DT: chest pain × GP red flag) | TC-FR03-04 | Automated | `lib/__tests__/reflux.test.ts`, `tests/integration/log-reflux.test.tsx` | ⏳ CI |
| On the phone: log severity 3 with two tags; No heartburn; Vomiting → GP card, no cheering Gus; Undo, Edit and Delete on Today; Save visible without scrolling at 412×892 and 360×780; the chest-pain line under "When did it start?" (since moved to the bottom, in small text: recheck on the phone) | TC-FR03-05 | Manual | Phone (Expo Go) | ✅ 2026-12-29 |
| Save, then "No heartburn" as a link under it, both in the pinned footer, at a large font too | TC-FR03-07 | Automated | `tests/integration/log-reflux.test.tsx` | ⏳ CI |
| Log heartburn asks "How bad was it?" first; a tap shows the word large and the flame grows with it | TC-FR03-08 | Automated | `tests/integration/log-reflux.test.tsx` | ⏳ CI |
| Migration v5 adds `reflux_log` + `reflux_tag` and keeps every stool, meal and favourite | TC-FR03-06 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |

Undo, Edit and Delete for heartburn are covered by TC-FR06-01/03/04 in `tests/integration/log-reflux.test.tsx` and `db/__tests__/reflux.test.ts`; Today's heartburn rows by TC-FR12-01. Food triggers stay on Log meal (FR-02 Scenario 3); Insights links them to heartburn in the 3 hours after a meal.

---

## FR-04 — Daily mood check-in (#8, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Fill it in and tap Done: one check-in is saved for today and Saved opens. Only the mood is required (Done is off without it); skipped questions are saved as NULL, never 0 or "none"; a double tap saves once | TC-FR04-01 | Automated | `lib/__tests__/checkIn.test.ts`, `db/__tests__/checkIn.test.ts`, `tests/integration/check-in.test.tsx` | ✅ CI |
| 2. Checking in again changes today's check-in (first time kept) and goes back, with no duplicate; the database itself refuses a second live one on a LOCAL day (BVA: 23:59 / 00:00; Dublin summer; no offset = UTC) | TC-FR04-02 | Automated | `db/__tests__/checkIn.test.ts`, `tests/integration/check-in.test.tsx` | ✅ CI |
| 3. Sleep in half hours from 0 to 24 (BVA: 0, 0.5, 23.5, 24): − at 0 stays at 0, + at 24 stays at 24; it starts at "–", the first tap gives 7 h, Clear goes back to "–" | TC-FR04-03 | Automated | `lib/__tests__/checkIn.test.ts`, `tests/integration/check-in.test.tsx` | ✅ CI |
| Undo (soft delete, form reopens with the same answers, a new check-in is allowed), an undone check-in is never changed, "Discard this log?" only when something changed | TC-FR04-04 | Automated | `lib/__tests__/checkIn.test.ts`, `db/__tests__/checkIn.test.ts`, `tests/integration/check-in.test.tsx` | ✅ CI |
| Saved: Gus cheers for Okay, Good and Great; calm, with a kind sentence, for Awful and Meh | TC-FR04-05 | Automated | `lib/__tests__/checkIn.test.ts`, `tests/integration/check-in.test.tsx` | ✅ CI |
| Today: the Mood button opens the check-in; its ring is empty or full ("not loaded" if the read fails, with Try again); the timeline row lists only answered questions; Edit and Delete work | TC-FR04-06 | Automated | `lib/__tests__/today.test.ts`, `db/__tests__/checkIn.test.ts`, `tests/integration/check-in.test.tsx` | ✅ CI |
| Migration v9 adds `check_in_log`, keeps existing data and refuses values out of range | TC-FR04-07 | Automated | `db/__tests__/checkIn.test.ts` | ✅ CI |
| A failed save keeps the answers and can be retried; if today's check-in can't be read, no form shows (it could overwrite it) until Try again works; reopened for another entry, no form shows until its answers are read | TC-FR04-08 | Automated | `tests/integration/check-in.test.tsx` | ✅ CI |
| "Delete this check-in" on the check-in screen, only for a saved one: asks first, Keep it changes nothing, Delete hides it (soft delete) and goes back; a failure says so and keeps the answers | TC-FR04-10 | Automated | `tests/integration/check-in.test.tsx` | ✅ CI |
| On the phone: check in, check in again, sleep limits, Undo, Edit and Delete on Today; Done visible without scrolling, also with large text | TC-FR04-09 | Manual | Phone (Expo Go) | ✅ 2026-12-31 |
| On the phone: "Delete this check-in" on the check-in screen, then the goal is back to 0/1 | TC-FR04-11 | Manual | Phone (Expo Go) | ✅ 2026-12-31 |
| A fast double tap opens one check-in, not two (the hidden, out-of-date copy could blank the saved answers); same for Log stool, Log meal and Log heartburn. Edit, then a very fast tap on that type's tile, opens a separate new form (never the old entry's answers). Uses the app's real layout and router | TC-FR04-12 | Automated | `tests/integration/one-screen.test.tsx` | ✅ CI |
| Midnight with the screen open: a new check-in belongs to the day Done is tapped; an opened one is still the one that changes (BVA: 23:58 / 00:02) | TC-FR04-13 | Automated | `tests/integration/check-in.test.tsx` | ✅ CI |
| On the phone: double-tap Mood quickly, save, Continue: you land on Today, not on a second check-in; the Log tab's four buttons open the right screens (that tab became History in Stage 9a) | TC-FR04-14 | Manual | Phone (Expo Go) | ✅ 2026-12-31 |

---

## FR-05 — Log water (#9, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. + Glass of water adds 250 ml and the total updates straight away: on screen before the save ends, then one row per glass (each tap its own glass); Today shows today's live glasses only (not undone, not yesterday) | TC-FR05-01 | Automated | `db/__tests__/water.test.ts`, `tests/integration/water.test.tsx` | ✅ CI |
| Migration v6 adds `water_log` and keeps every stool, meal and heartburn log; a glass holds 1–2000 ml (BVA: 0, 1, 2000, 2001) | TC-FR05-02 | Automated | `db/__tests__/schema.test.ts` | ✅ CI |
| The day's total is the SUM of live glasses on the local day (Dublin summer midnight edges; undone glasses never count; 0 when none) | TC-FR05-03 | Automated | `db/__tests__/water.test.ts` | ✅ CI |
| No Undo toast for water (its sheet replaces it, any time): adding and removing never show one | TC-FR05-04 | Automated | `tests/integration/water.test.tsx` | ✅ CI |
| A failed save takes the glass back off and says "Couldn't add water. Please try again."; a failed read says "Couldn't load today's water." with Try again, and + Glass of water still works | TC-FR05-05 | Automated | `tests/integration/water.test.tsx` | ✅ CI |
| How amounts read: in glasses of 250 ml (BVA: 0, 1, 2 glasses); under the circle, TalkBack and confirm-box text | TC-FR05-06 | Automated | `lib/__tests__/water.test.ts` | ✅ CI |
| Confirm saves (Motion): haptic on the tap; tick and one pulse when the tap counts; Reduce Motion keeps the tick, no pulse | TC-FR05-07 | Automated | `components/__tests__/QuickLogButton.test.tsx` | ✅ CI |
| Removing water any time: tap the amount under the Water circle for the sheet; "Remove a glass" takes off today's newest glass, again and again (off at 0 ml); "Remove all water today" there, a long press on the circle or TalkBack's action asks first, then takes off every glass of today (never other days); a glass then "Remove a glass" straight away removes that glass; TalkBack has every action on the circle too, and hears each change and the new total; a failed removal changes nothing and says so; soft delete only | TC-FR05-09 | Automated | `db/__tests__/water.test.ts`, `tests/integration/water.test.tsx` | ⏳ CI |
| Water is a goal, not a limit: past 4 L, at each whole litre (BVA 3750/4000/4250/5000), + asks "Add another glass?" first ("No, that's all" adds nothing); past 2 L the ring stays full and the amount reads "9 of 8" glasses | TC-FR05-10 | Automated | `lib/__tests__/water.test.ts`, `lib/__tests__/today.test.ts`, `tests/integration/water.test.tsx` | ✅ CI |
| Never a made-up total: if today's total isn't known (failed read) + saves first, then reads it; after midnight the total is re-read for the new day; a read that started before a tap is thrown away and read again, after that glass has saved; a failed read forgets the total, and the next save reads the real one; a removal never runs while a glass is saving, and a read never starts while one is; fast − taps are queued, none dropped; − shows the real total after removing (a reload mid-removal can't count a glass twice); the tick only follows a save that worked (TC-FR05-01) | TC-FR05-11 | Automated | `tests/integration/water.test.tsx` | ✅ CI |
| Your own goal (#53): the amount under the Water circle opens the sheet, and "Change your goal" there opens the picker (one pop-up at a time); the picker offers 4 to 16 glasses (1–4 L) with the safety line "If a doctor has told you how much to drink, follow their advice."; Save updates the amount and ring and survives a restart; Cancel changes nothing; a failed save says so and stays open; Today waits for the goal before fading in, and a goal that can't be read shows the amount alone and says something wasn't loaded (no popup, no question); migration v8 adds `water_goal_ml` (NULL = 2 L; CHECK 1000–4000, steps of 250: BVA 999/1000/4000/4250) | TC-FR05-12 | Automated | `db/__tests__/schema.test.ts`, `db/__tests__/profile.test.ts`, `lib/__tests__/water.test.ts`, `lib/__tests__/today.test.ts`, `tests/integration/water-goal.test.tsx` | ✅ CI |
| "Goal reached" popup (#53): only the + that takes today's total from under the goal to it (BVA 1750→2000 yes, 2000→2250 no, unknown total no); cheering Gus, 10 confetti pieces, "Well done! You've hit your water goal!", a success buzz; Thanks or a tap outside closes it; once per local day (− then + again, or a restart, doesn't repeat it; a new day, or saving a different goal, does; saving 2 L when none was ever set is the same goal); never after an earlier glass's save failed; Gus crouches, jumps, squashes and his sprout settles after him; TalkBack reads the message and Thanks, not "Close"; Reduce Motion: no confetti or jump; the user's own goal counts | TC-FR05-13 | Automated | `lib/__tests__/water.test.ts`, `db/__tests__/profile.test.ts`, `tests/integration/water-goal.test.tsx` | ✅ CI |
| "Add another glass?" follows the goal: from the goal + 2 L, never below 4 L, then each litre (BVA per goal: 2 L→4 L, 3 L→5 L, 2.25 L→4.25 L, 4 L→6 L) | TC-FR05-14 | Automated | `lib/__tests__/water.test.ts`, `tests/integration/water-goal.test.tsx` | ✅ CI |
| On the phone: three taps = 750 ml with tick and buzz each time; − → 500 ml; long press → Remove all asks, then 0 ml; no Undo bar; Today shows the wireframe's coloured tiles; total right after leaving Today and coming back; fits at 360×780 and with a big font | TC-FR05-08 | Manual | Phone (Expo Go) | ⏳ waiting for your phone test |

The ring round the Water circle fills towards the goal (TC-FR13-12). Glasses aren't listed in Today's timeline (the total is under the circle); the sheet and the long press replace an Undo toast.

---

## FR-06 — Undo and edit entries (#10, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Undo soft-deletes the entry (row kept, hidden from counts) and reopens Log stool pre-filled; a second tap does nothing; a late pre-fill never overwrites the user's taps; once Undo starts, Continue is disabled and Back is held until it finishes; a failed Undo stays on Saved with its error; the pre-fill only copies an undone entry (never a live one, so no duplicates) | TC-FR06-01 | Automated | `tests/integration/log-stool.test.tsx`, `db/__tests__/schema.test.ts` | ✅ CI |
| 1. On the phone: Undo from Saved, count goes back down, form shows the same choices | TC-FR06-02 | Manual | Phone: Database card count before/after | ✅ 2026-12-24 |

| 2. Edit from the Today timeline: the form loads that live entry; Save updates it in place (same time and offset, no new row) and goes back to Today without the Saved screen; switching to "nothing passed" clears the type; closing unchanged leaves straight away, after a change it asks; an undone or unknown entry can't be edited, also if it's undone while the form is open; a failed read says so and offers Try again (EP: live / undone / unknown / failed; ST: loading → ready / missing) | TC-FR06-03 | Automated | `tests/integration/today.test.tsx`, `db/__tests__/schema.test.ts`, `lib/__tests__/today.test.ts` | ✅ CI |
| Delete from the Today timeline: "Delete this entry?" → Keep it changes nothing; Delete soft-deletes (row kept) and the entry leaves the list | TC-FR06-04 | Automated | `tests/integration/today.test.tsx` | ✅ CI |
| 2. On the phone: log, edit to Type 6, delete; the Database card count follows | TC-FR06-05 | Manual | Phone (Today, then Gallery) | ✅ 2026-12-26 |

Scenario 1's "XP or streak removed" is traced with FR-13 (TC-FR13-04 and TC-FR13-05). The 5-second Undo toast comes with the first quick log (+ Glass of water).

## FR-14 — Saved screen with Gus (#18, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| Saved after a stool, meal or "No heartburn": cheering Gus jumps (crouch, squash, arms swing, sprout settles), 10 confetti pieces, one success buzz; Continue works at once | TC-FR14-01 | Automated | `tests/integration/log-stool.test.tsx` | ✅ CI |
| A red flag or a heartburn episode: calm Gus, no confetti, no buzz | TC-FR14-02 | Automated | `tests/integration/log-stool.test.tsx`, `tests/integration/log-reflux.test.tsx` | ✅ CI |
| Reduce Motion: no jump, confetti or tile pop; the buzz stays | TC-FR14-03 | Automated | `tests/integration/log-stool.test.tsx`, `tests/integration/streak-xp.test.tsx` | ✅ CI |
| On the phone: the cheer after a stool, a meal and No heartburn; calm Gus after Blood; Continue taps straight away | TC-FR14-04 | Manual | Phone (Expo Go) | ✅ 2026-12-31 |
| Saved is laid out from the top, so Gus doesn't jump when the message and cards arrive | TC-FR14-05 | Automated | `tests/integration/streak-xp.test.tsx` | ⏳ CI |

---

## FR-17 — Red-flag GP cards (#21, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Blood or black stool → "Worth a chat with your GP" card on Saved, calm heading (DT: blood × black); the card still shows if reading the entry back fails (Log stool passes the red flag along); on the form the card scrolls into view and is announced; and Gus never cheers while the result is unknown | TC-FR17-01 | Automated | `lib/__tests__/stool.test.ts`, `components/__tests__/GpCard.test.tsx`, `tests/integration/log-stool.test.tsx` | ✅ CI |
| 1. On the phone: tick Blood, save, card shows, no cheering Gus, no sound | TC-FR17-02 | Manual | Phone | ✅ 2026-12-24 |

Today shows no GP card and no GP words (decided 2026-12-30: it repeated on every visit); a flagged entry in Today's log shows a brick hazard triangle, and TalkBack reads the GP sentence as part of that entry. The card shows on Saved after logging, and live on the Log stool form (as soon as Blood or Black is ticked, so an edit sees it too) and on the heartburn form; TC-FR17-01 in `tests/integration/today.test.tsx` and TC-FR03-03 in `tests/integration/log-reflux.test.tsx` check Today has none. FR-17 Scenario 2 (diarrhoea 3 days in a row → card on Today) is still to build and will need its own place on Today.

Scenarios 2 (diarrhoea 3 days) and 3 (heartburn 3+ weeks) come with Today's and Insights' pattern checks.

---

## FR-12 — Today dashboard (#16, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1. Today opens first and shows Gus with a full sentence from today's count, the Stool tile, and today's live entries on the LOCAL day, newest first (EP: none / some / undone / other days / other time zone; BVA: midnight); a failed read offers Try again; coming back from the background (e.g. the next morning) or midnight passing reloads it, and it fades in once only after everything has loaded | TC-FR12-01 | Automated | `tests/integration/today.test.tsx`, `lib/__tests__/today.test.ts`, `db/__tests__/schema.test.ts` | ✅ CI |
| 2. Log something, come back: the list and sentence are updated (reload on focus) | TC-FR12-02 | Manual | Phone | ✅ 2026-12-26 |
| Layout: tab bar stays pinned, list scrolls, no overflow at 412×892 and 360×780; Accessibility Scanner clean; TalkBack reads each row and its Edit/Delete as one sentence | TC-FR12-03 | Manual | Phone (Accessibility Scanner, TalkBack) | ✅ 2026-12-26 (layout); Scanner and TalkBack need a development build |
| Idle Gus (docs/animations.md 3): on every focus he drops in (60 up, ease in, squash 1.14 × 0.84, small rebound), then bobs (2.6s), his sprout sways ±6° (2.2s, starts 100ms after he lands) and he blinks every 4s; leaving Today stops everything, coming back replays the drop | TC-FR12-04 | Automated | `components/__tests__/Mascot.test.tsx` | ✅ CI |
| Reduce Motion: Gus stays fully still (no drop, bob, sway or blink); Gus elsewhere (Saved, gallery) doesn't move; the one Reduce Motion hook asks the phone again when a screen opens and follows changes live | TC-FR12-05 | Automated | `components/__tests__/Mascot.test.tsx`, `hooks/__tests__/useReduceMotion.test.ts` | ✅ CI |
| On the phone: Gus drops in each time you open Today, bobs, sways and blinks, with no jank and taps never blocked; still with Remove animations on | TC-FR12-06 | Manual | Phone (Expo Go) | ⏳ waiting for your phone test |

Streak, XP, water and daily goals (the rest of Scenario 1) are traced with FR-13 and FR-05.

## FR-13 — Streaks, XP and daily goals (#17)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| 1 and 2. Streak = local days in a row with a log; today not logged yet doesn't break it; a missed day does (EP: none / in a row / gap / future day; BVA: today, yesterday, the day before; month, year, leap day and clock changes) | TC-FR13-02 | Automated | `lib/__tests__/streak.test.ts` | ✅ CI |
| 3. XP: 10 for each stool, meal, heartburn log and check-in, and 10 per day with water | TC-FR13-03 | Automated | `lib/__tests__/xp.test.ts` | ✅ CI |
| What they're counted from: every log type, on its LOCAL day (BVA: 23:59 / 00:00); deleted rows never count; "Tried, nothing passed" and "No heartburn" do | TC-FR13-04 | Automated | `db/__tests__/streakXp.test.ts` | ✅ CI |
| Today shows them; Undo, Delete and the first / last glass of water change them; a failed read shows "–", never 0; the water "Try again" button (shown only when the water read failed) reloads them too; a slow old read never replaces a newer one | TC-FR13-05 | Automated | `tests/integration/streak-xp.test.tsx` | ✅ CI |
| 3. Saved shows the day streak and XP earned +10 after a stool, meal, heartburn log or check-in, never beside a GP card (water doesn't open Saved) | TC-FR13-06 | Automated | `tests/integration/streak-xp.test.tsx` | ✅ CI |
| On the phone: log a stool (+10 on Saved and Today), Undo, Delete, water, and Blood (no tiles) | TC-FR13-07 | Manual | Phone (Expo Go) | ✅ 2026-12-31 |
| The streak and XP pills each stay on one line at one size: they grow with the phone's font size until the line is full (EP: 320, 360 and 412 dp phones, font sizes 0.85 to 3, short to very long numbers) | TC-FR13-09 | Automated | `lib/__tests__/statsBar.test.ts`, `tests/integration/streak-xp.test.tsx` | ⏳ CI |
| On the phone: at the normal font size and near the largest, the three numbers at the top of Today are on one line, lined up and fully visible | TC-FR13-08 | Manual | Phone (Expo Go) | ✅ 2026-12-31 |
| The pills are fitted to the room Today's real layout leaves (side padding, flame, gaps and the light/dark switch) on a 320 dp phone with a double-size font | TC-FR13-10 | Automated | `tests/integration/streak-xp.test.tsx` | ⏳ CI |
| Saved shows this week as seven circles, ticked only on days with a log, with "N days in a row" and "+10 XP" | TC-FR13-11 | Automated | `tests/integration/streak-xp.test.tsx` | ⏳ CI |
| Today's round buttons show today's value: meals of 3, water in glasses, heartburn (nothing logged is not "None") and mood; "not loaded" after a failed read; their rings fill towards the goal; no word under them ever breaks: a smaller size, then two a line (320 to 412 dp, font sizes 0.85 to 2) | TC-FR13-12 | Automated | `lib/__tests__/redesign.test.ts` | ⏳ CI |
| Gus's sentence names what is left of the four goals, says when nothing or everything is done, and never guesses when something couldn't be read | TC-FR13-13 | Automated | `lib/__tests__/redesign.test.ts` | ⏳ CI |

| Today layout | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| Today: streak and XP pills, Gus's sentence, "Log stool" and four round buttons (Water, Meals, Heartburn, Mood), counted only from the user's logs, never a guess when a count failed to load (BVA at each target); placeholder Cigarette / Vape / Drink chips are dimmed, not tappable, and read "not built yet" | TC-FR13-01 | Automated | `lib/__tests__/today.test.ts`, `tests/integration/today.test.tsx`, `tests/integration/log-meal.test.tsx` | ⏳ CI |

---

## FR-26 — Launch screens: Gus and the Loobly name (#33, in progress)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| "Intro seen" is remembered in `user_profile` (migration v7, one row, id = 1); a new install hasn't seen it; marking twice keeps the first time; upgrading from v6 keeps every log | TC-FR26-01 | Automated | `db/__tests__/profile.test.ts`, `db/__tests__/schema.test.ts` | ✅ CI |
| 1. First launch: screen 1 (Gus drops in from 160 up, squash, light buzz at 440ms, waves twice), screen 2 (Gus shrinks up, "Loobly" pops in, "Get to know your gut"), then a 0.4s hand-over (content fades out, yellow fades to Today's top colour, Today fades in), then Today (onboarding later), and never again | TC-FR26-02 | Automated | `tests/integration/intro.test.tsx` (incl. screen 2's Gus starting at screen 1's size and spot), `components/__tests__/Mascot.test.tsx` | ✅ CI |
| 3. A tap anywhere skips on, once only; if saving "seen" fails it still goes on; it always ends on Today (top of the page), also from the dev gallery and after React re-runs the screen | TC-FR26-03 | Automated | `tests/integration/intro.test.tsx` | ✅ CI |
| 4. Reduce Motion: screen 2 still for 1s, then the fade-only hand-over (BVA: 1399 / 1400 ms); turned on mid-intro it goes still, and a still screen stays still if it's turned off | TC-FR26-04 | Automated | `tests/integration/intro.test.tsx` | ✅ CI |
| Launch check: not seen shows the intro, seen goes straight to the app, a failed check goes straight to the app | TC-FR26-05 | Automated | `lib/__tests__/launch.test.ts` | ✅ CI |
| On the phone: fresh install (or cleared app data) shows the intro once; the next launch goes straight to Today; no sound | TC-FR26-07 | Manual | Phone (Expo Go) | ⏳ waiting for your phone test |
| 2 and 5. Native splash (Gus on yellow) and no white flash: needs `app.json` splash settings and a development build (Expo Go shows its own splash) | TC-FR26-06 | Manual | Development build | ⏳ later (first development build) |

## FR-29 — History: look back at any day, and add to it (#63)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| Weeks run Monday to Sunday and months are whole weeks (BVA: New Year, leap February, 4 to 6 weeks, both clock changes); moving never passes today; headings and TalkBack words | TC-FR29-01 | Automated | `lib/__tests__/calendar.test.ts` | ✅ CI |
| Dots: each kind marks its local day once, deleted rows never (BVA: 23:59 / 00:00, UTC+14 / UTC-12) | TC-FR29-02 | Automated | `db/__tests__/history.test.ts` | ✅ CI |
| 1. Opens on this week with today chosen, its entries and one water total | TC-FR29-03 | Automated | `tests/integration/history.test.tsx` | ✅ CI |
| 2. Another day, week or month shows only that day's entries; future days can't be tapped | TC-FR29-04 | Automated | `tests/integration/history.test.tsx` | ✅ CI |
| 3. Edit opens that entry and keeps its day; Delete asks, hides it (soft delete), clears its colour and corrects the streak and XP | TC-FR29-05 | Automated | `tests/integration/history.test.tsx` | ✅ CI |
| A failed read says so with Try again, never "nothing logged"; the other parts still show | TC-FR29-06 | Automated | `tests/integration/history.test.tsx` | ✅ CI |
| A slow read, or a delete that finishes late, never replaces a newer day or view; after midnight today moves on | TC-FR29-07 | Automated | `tests/integration/history.test.tsx` | ✅ CI |
| On the phone: go back a month, edit and delete an old entry, then check Today's streak and XP | TC-FR29-08 | Manual | Phone (Expo Go) | ✅ 2026-12-31 |
| Editing a past day's check-in names the day and asks about "that day" and "the night before"; today's still says "today" | TC-FR29-09 | Automated | `tests/integration/history.test.tsx` | ✅ CI |
| Every day in the calendar is at least 44 dp wide (BVA: 320, 347, 348, 360 and 412 dp phones) | TC-FR29-11 | Automated | `tests/integration/history.test.tsx` | ✅ CI |
| On the phone: open an old check-in from History and read its questions | TC-FR29-10 | Manual | Phone (Expo Go) | ✅ 2027-01-01 |
| 9b. A day and a clock time make the right moment (BVA: 00:00, 23:59, the minute before, at and after now, leap day, both clock changes); broken or future days and times are ignored | TC-FR29-12 | Automated | `lib/__tests__/backdate.test.ts` | ✅ CI |
| 9b. "+ Add to this day" opens each log screen for the chosen day; Cancel opens nothing | TC-FR29-13 | Automated | `tests/integration/add-to-day.test.tsx` | ✅ CI |
| 9b. Stool, "nothing passed", heartburn, "No heartburn", a meal and Log it wait for a time, then save on that day at that time; a future time is refused; an ordinary log is unchanged | TC-FR29-14 | Automated | `tests/integration/add-to-day.test.tsx` | ✅ CI |
| 9b. Undo on Saved brings back the same choices, day and time (stool, meal, heartburn, mood) | TC-FR29-15 | Automated | `tests/integration/add-to-day.test.tsx` | ✅ CI |
| 9b. Mood: a new one is saved at midday with past wording; a day that has one opens it, never a second; the picked day is kept past midnight (BVA: 23:58 / 00:01) | TC-FR29-16 | Automated | `tests/integration/add-to-day.test.tsx` | ✅ CI |
| 9b. Filling a missed day joins the streak back together, and adds its XP | TC-FR29-17 | Automated | `tests/integration/add-to-day.test.tsx` | ✅ CI |
| 9b. On the phone: add a meal to yesterday with the phone's clock, Undo, add it again, then check Today's streak and XP; a normal log from Today asks for no time | TC-FR29-18 | Manual | Phone (Expo Go) | ✅ 2027-01-01 |
| 9b. A double tap opens one form for that day, and a new log from Today never reuses it | TC-FR29-19 | Automated | `tests/integration/one-screen.test.tsx` | ✅ CI |
| The calendar's colours: each day shows every kind of stool it had (hard, healthy, loose), never an average, with a sign for hard and loose and a dot for other logs only; "nothing passed" has no colour; TalkBack hears the same; local days (BVA: 23:59 / 00:00, UTC+14 / UTC-12), deleted rows never | TC-FR29-20 | Automated | `lib/__tests__/calendar.test.ts`, `db/__tests__/history.test.ts`, `tests/integration/history.test.tsx` | ⏳ CI |

## FR-15 — Insights chart (#19)

Bars, with an average per kind of stool (never one for the day), and healthy days out of the days logged. Stage 11 drew dots; Stage 11b made them bars and added heartburn days and average sleep.

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| Each day's average per kind of stool (EP: types 1–7, mixed days) | TC-FR15-01 | Automated | `lib/__tests__/stoolChart.test.ts` | ⏳ CI |
| "Nothing passed" is never in an average; undone entries never count; local days (BVA: 23:59 / 00:00) | TC-FR15-02 | Automated | `lib/__tests__/stoolChart.test.ts` | ⏳ CI |
| Healthy days out of the days logged (EP: healthy, mixed, tried, none) | TC-FR15-03 | Automated | `lib/__tests__/stoolChart.test.ts` | ⏳ CI |
| What TalkBack reads for a day and a month | TC-FR15-05 | Automated | `lib/__tests__/stoolChart.test.ts` | ⏳ CI |
| Every day of a month (BVA: 28, 29, 30 and 31 days) | TC-FR15-06 | Automated | `lib/__tests__/stoolChart.test.ts` | ⏳ CI |
| Bars never touch or leave the chart, and looser is taller (BVA: 320, 360 and 412 dp; font size x1, x1.3 and x2) | TC-FR15-08 | Automated | `lib/__tests__/stoolChart.test.ts` | ⏳ CI |
| 1. A week of logs: coloured bars with averages, and the healthy days | TC-FR15-09 | Automated | `tests/integration/insights.test.tsx` | ⏳ CI |
| 1. A hard and a loose stool on one day: two bars, not a healthy day | TC-FR15-10 | Automated | `tests/integration/insights.test.tsx` | ⏳ CI |
| "Nothing passed" is a very short bar: logged, not healthy | TC-FR15-11 | Automated | `tests/integration/insights.test.tsx` | ⏳ CI |
| Nothing logged shows no numbers; an undo takes its bar away | TC-FR15-12 | Automated | `tests/integration/insights.test.tsx` | ⏳ CI |
| 2. Week/Month, half the width each, with the bars growing unless Reduce Motion is on | TC-FR15-13 | Automated | `tests/integration/insights.test.tsx`, `tests/integration/history.test.tsx` | ⏳ CI |
| Opened again in a new week, it moves on | TC-FR15-14 | Automated | `tests/integration/insights.test.tsx` | ⏳ CI |
| A failed read says so, and "Try again" works | TC-FR15-15 | Automated | `tests/integration/insights.test.tsx` | ⏳ CI |
| The queries: live stools, meals with tags, heartburn and sleep, by local day | TC-FR15-16 | Automated | `db/__tests__/insights.test.ts` | ⏳ CI |
| On the phone: two kinds on one day, undo, "nothing passed", Month, dark mode, large text | TC-FR15-17 | Manual | Phone (Expo Go) | ✅ 2027-01-01 |
| A slow, outdated read never replaces the newer one | TC-FR15-18 | Automated | `tests/integration/insights.test.tsx` | ⏳ CI |
| Heartburn days: days, not episodes; only "No heartburn" is 0, nothing logged is unknown | TC-FR15-19 | Automated | `lib/__tests__/insightNumbers.test.ts` | ⏳ CI |
| Average sleep: 0 hours counts, unanswered doesn't | TC-FR15-20 | Automated | `lib/__tests__/insightNumbers.test.ts` | ⏳ CI |
| Both follow Week and Month on the screen, with a line each when large text wouldn't fit (BVA: 360 dp, font size x1 and x1.5) | TC-FR15-21 | Automated | `tests/integration/insights.test.tsx` | ⏳ CI |
| On the phone: the bars, both numbers, Gus's pattern, Month, Irish, dark mode, large text | TC-FR15-22 | Manual | Phone (Expo Go) | ⏳ |

## FR-16 — Food patterns (#20), the free pattern

Detailed reports come later, in Pro.

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| The food heartburn came after most, with both counts | TC-FR16-01 | Automated | `lib/__tests__/insightNumbers.test.ts` | ⏳ CI |
| When to show one (BVA: 4 and 5 meals a side, a gap of 20 in 100), ties, never "less with", undone entries, a meal still in its 3 hours (BVA) | TC-FR16-02 | Automated | `lib/__tests__/insightNumbers.test.ts` | ⏳ CI |
| Loose stools: types 6 and 7 only, and foods only (never Large meal or Lay down); the first two days read are left out | TC-FR16-03 | Automated | `lib/__tests__/insightNumbers.test.ts` | ⏳ CI |
| The card's words: both counts; nothing stands out | TC-FR16-04 | Automated | `tests/integration/insights.test.tsx` | ⏳ CI |
| "See those meals": a card for each live meal with that tag, newest first, Edit and Delete, none, a failed read | TC-FR16-05 | Automated | `tests/integration/pattern-meals.test.tsx`, `db/__tests__/insights.test.ts` | ⏳ CI |
| "Constipated, Healthy, Loose" on one line, on Insights and History (BVA: 360 and 412 dp, font size x1 to x1.5) | TC-FR15-23 | Automated | `lib/__tests__/stoolChart.test.ts` | ⏳ CI |

## FR-21 — Badges (#25)

| Scenario | Test case | Type | Where / how | Result |
|---|---|---|---|---|
| Streak badges count the longest streak ever, so a missed day never takes one away (EP: none / one run / two runs / joined; BVA: year end, leap day, one and two days after today, as after flying west) | TC-FR21-01 | Automated | `lib/__tests__/badges.test.ts` | ⏳ CI |
| The four numbers badges are measured against: logs, kinds, longest streak and XP | TC-FR21-02 | Automated | `lib/__tests__/badges.test.ts` | ⏳ CI |
| A badge is earned on its target, not before (BVA: 2/3, 6/7 and 29/30 days; 90/100, 490/500 and 990/1,010 XP; 4/5 kinds; 0/1 log) | TC-FR21-03 | Automated | `lib/__tests__/badges.test.ts` | ⏳ CI |
| Only badges this entry earned are new; one entry can earn two | TC-FR21-04 | Automated | `lib/__tests__/badges.test.ts` | ⏳ CI |
| The words on a badge, and what TalkBack reads | TC-FR21-05 | Automated | `lib/__tests__/badges.test.ts` | ⏳ CI |
| Counting without the entry just saved, for every kind of log | TC-FR21-06 | Automated | `db/__tests__/streakXp.test.ts` | ⏳ CI |
| 1. First log: Saved shows "New badge: First log" once; not for the second log, and never beside a GP card, though Insights still has it | TC-FR21-07 | Automated | `tests/integration/badges.test.tsx` | ⏳ CI |
| 2. Insights lists every badge; locked ones are grey with a padlock and their progress; hiding the only log (the soft delete Undo and Delete use) locks First log again; a failed read says so and "Try again" works | TC-FR21-08 | Automated | `tests/integration/badges.test.tsx` | ⏳ CI |
| On the phone: earned and locked badges in light and dark, earn one, then undo it | TC-FR21-09 | Manual | Phone (Expo Go) | ✅ 2027-01-01 |

## EN-06 — Two languages (Stage 12, no issue yet)

| Scenario | Test case | Type | Where | Result |
|---|---|---|---|---|
| Irish phone: Irish. English, French or unknown: English. A choice in Settings wins (DT) | TC-EN06-01 | Automated | `lib/__tests__/i18n.test.ts` | ⏳ CI |
| A damaged saved choice matches the phone (EP) | TC-EN06-02 | Automated | `lib/__tests__/i18n.test.ts` | ⏳ CI |
| Plural forms at every edge: 0, 1, 2, 3, 6, 7, 10, 11, 21 (BVA) | TC-EN06-03 | Automated | `lib/__tests__/i18n.test.ts` | ⏳ CI |
| No text is missing or blank in either language, each pair has the same fill-in words, and Irish plurals have all five forms | TC-EN06-04 | Automated | `lib/__tests__/i18n.test.ts` | ⏳ CI |
| Words and numbers are filled in; a missing one stays visible and never crashes | TC-EN06-05 | Automated | `lib/__tests__/i18n.test.ts` | ⏳ CI |
| The phone changes language while Loobly is in the background: it follows when it comes back, unless a language was picked | TC-EN06-06 | Automated | `tests/integration/language.test.tsx` | ⏳ CI |
| The error screen is in the user's language, and Retry works | TC-EN06-07 | Automated | `tests/integration/language.test.tsx` | ⏳ CI |
| No words are written straight into the code of any screen, component, hook or `lib/` file | TC-EN06-09 | Automated | `lib/__tests__/i18n.test.ts` | ⏳ CI |
| Safety wording: 112 and 999 in both languages, and every safety text is on the two-check list | TC-EN06-10 | Automated | `lib/__tests__/i18n.test.ts` | ⏳ CI |
| On the phone: change the phone's language with a half-filled log open | TC-EN06-08 | Manual | Phone (Expo Go) | ✅ 2027-01-02 |

## FR-30 — Choose my language (Stage 12, no issue yet)

| Scenario | Test case | Type | Where | Result |
|---|---|---|---|---|
| Gaeilge changes the screen and the tabs at once, and is there next time | TC-FR30-01 | Automated | `tests/integration/language.test.tsx` | ⏳ CI |
| Changing it only redraws: a half-filled stool, and a stool, meal, heartburn or check-in being edited, keep their answers | TC-FR30-02 | Automated | `tests/integration/language.test.tsx`, `tests/integration/irish-screens.test.tsx` | ⏳ CI |
| Storage fails: it still changes, and says so in that language | TC-FR30-03 | Automated | `tests/integration/language.test.tsx` | ⏳ CI |
| Today has a link to Settings | TC-FR30-04 | Automated | `tests/integration/today.test.tsx` | ⏳ CI |
| Every screen in Irish, empty and with a full day: no English word is shown or read out | TC-FR30-06 | Automated | `tests/integration/irish-screens.test.tsx` | ⏳ CI |
| The blood, chest pain and GP cards show in Irish, on the form and on Saved | TC-FR30-07 | Automated | `tests/integration/irish-screens.test.tsx` | ⏳ CI |
| Longer Irish words fit under their pictures at 320, 360 and 412 dp, up to font size 2 (BVA) | TC-FR30-08 | Automated | `tests/integration/irish-screens.test.tsx` | ⏳ CI |
| An error already on the screen changes language too | TC-FR30-09 | Automated | `tests/integration/irish-screens.test.tsx` | ⏳ CI |
| The longest Irish month fits on one line in History at 360 and 412 dp, so the calendar doesn't jump | TC-FR30-10 | Automated | `tests/integration/irish-screens.test.tsx` | ⏳ CI |
| On the phone: switch, restart, large text (TalkBack not tested yet, see Before release) | TC-FR30-05 | Manual | Phone (Expo Go) | ✅ 2027-01-02 |

## Not yet traced

Other tests that support the components but don't map to an acceptance scenario on their own (e.g. Chip and Mascot rendering and accessibility) run in CI without an ID. Give them one when a story's scenario depends on them.

Next up: see `docs/PROGRESS.md`.
