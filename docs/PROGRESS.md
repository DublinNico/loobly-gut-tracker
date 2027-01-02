# Loobly — progress

Read this at the start of every session.

## Stages

| # | Stage | Status |
|---|---|---|
| 0 | Foundations: theme tokens, Nunito, 4 tabs, Jest, this file | ✅ Done (2026-12-23) |
| 1 | Core components: ChunkyButton, Chip, Card, ProgressBar, Mascot (Gus) | ✅ Done (2026-12-23) |
| 2 | Database: `db/schema.sql`, `db/db.ts`, splash waits for DB | ✅ Done (2026-12-24) |
| 3 | Log stool + Saved screen + Undo (soft delete) + discard prompt | ✅ Done (2026-12-26) |
| 3b | Data quality: local day + UTC offset, insight counting rules, profile history design (EN-05) | ✅ Done (2026-12-26) |
| 4 | Today timeline (edit/delete past entries) | ✅ Done (2026-12-26) |
| 5 | Log a meal with food tags (FR-02 #6) | ✅ Done (2026-12-27) |
| 5b | Meal favourites and recent meals (FR-02 Scenario 2) | ✅ Done (2026-12-29) |
| 6 | Log heartburn or no heartburn (FR-03 #7) + type scale | ✅ Done (2026-12-29) |
| 7 | Log water + Today in the wireframe layout + Gus's idle animation + first-launch intro (FR-05 #9, FR-12/13, FR-26 #33) | ✅ Done (2026-12-30) |
| 7c | Water goal: your own daily goal + goal-reached popup with Gus and confetti (#53, FR-05/FR-13) | ✅ Done (2026-12-31) |
| 7d | Meals need their contents ("None of these" for plain meals) + Gus cheers on Saved (#56 FR-02, FR-14 #18) | ✅ Done (2026-12-31) |
| 7b | Daily mood check-in (FR-04 #8) | ✅ Done (2026-12-31) |
| 8 | Streaks and XP on Today and Saved (FR-13 #17, part of FR-14 #18) | ✅ Done (2026-12-31) |
| 9a | History: look back at any day, edit and delete its entries (FR-29 #63) | ✅ Done (2027-01-01) |
| 9b | Add a forgotten entry to a past day (FR-29 #63) | ✅ Done (2027-01-01) |
| Redesign | The "Gold" look on every screen, in light and dark (`docs/REDESIGN.md`) | ✅ Done (2027-01-01) |
| 10 | Badges on Insights and Saved (FR-21 #25) | ✅ Done (2027-01-01) |
| Redesign 2 | "Big Gus": one strong colour per screen, big pictures, few boxes, in light and dark (`docs/REDESIGN.md`) | ✅ Done (2027-01-01) |
| 11 | Insights chart: week or month of stools (FR-15 #19) | ✅ Done (2027-01-01) |
| 12 | Two languages (Irish and English) and a way into Settings (EN-06, FR-30) | ✅ Done (2027-01-02) |
| 11b | Insights redesign: bar chart, heartburn days, average sleep and one food pattern (FR-15 #19, part of FR-16 #20) | ⏳ Built and reviewed, to be phone-tested and committed |
| 13 | Development build with real encryption (EN-04 #4) | ⏳ Sprint 6 |
| 14 | Medicines and injection sites (FR-09 #13, FR-10 #14); start the data protection impact assessment | ⏳ Sprint 7 |
| 15 | Reminders (FR-11 #15) | ⏳ Sprint 8 |
| 16 | Onboarding and age gate (FR-07 #11, FR-08 #12); impact assessment signed off | ⏳ Sprint 9 |
| 17 | Remaining GP cards (FR-17 #21) and Irish food tags | ⏳ Sprint 10 |
| 18 | Accounts | ⏳ Sprint 11 |
| 19 | Discussion area and moderation | ⏳ Sprints 12–13 |
| 20 | Toilet map | ⏳ Sprints 14–15 |
| 21 | Delete my data (FR-19 #23), privacy notice, website; text freeze | ⏳ Sprint 16 |
| 22 | Testing with real users; final Irish approval | ⏳ Sprint 17 |
| Launch | Store review and fixes, for 10 August 2027 | ⏳ Sprint 18 |

Sprints 12 to 18 are draft targets, and each stage is still confirmed in its briefing. Encrypted backup (FR-22 #26) goes in if there's room. After launch: smoking and drinks (#34), sounds (#31), app lock (#24), PDF export (#22), food patterns (#20), Pro (#27), AI (#28) and barcodes (#55).

## Before release

One list for everything that must be done before the first Play Store build. Tick items off here; stage sections below only add new ones.

- [ ] `app.json`: add `["expo-sqlite", { "useSQLCipher": true }]`. Without it a release build has no encryption and refuses to start ("This build has no database encryption…", `db/db.ts`). Security check, 2026-12-30.
- [ ] `app.json`: set `android.allowBackup` to false, so Android never restores the database to a new phone without its key (`docs/support.md`, Known risks).
- [ ] CLAUDE.md: add a per-user rate limit to the AI proxy rule (stats only, never raw logs, plus a cap on requests per user per day). Security check, 2026-12-30.
- [ ] Support email set up, and added to `docs/support.md`.
- [ ] Google Play account type checked: Google says health apps need an organisation account, with a D-U-N-S number. Ask whether that covers Loobly.
- [ ] Every Irish text approved by a fluent speaker, safety wording twice (`docs/translations.md`). The reviewer is still to be found.
- [ ] Data protection impact assessment signed off before any account code. A solicitor or data protection adviser checks it, the consent wording and the community rules.
- [ ] Someone named to moderate the discussion area each day.
- [ ] Web page for deleting an account, linked from Google Play.
- [ ] Dependabot alerts cleared.
- [ ] Accessibility Scanner and TalkBack checked on a development build, in both languages. TalkBack wasn't tried on the phone in Stage 12; only its words are tested. Best done by someone who uses it every day.
- [ ] Native splash (Gus on yellow #FFD23F, `app.json` splash settings) and "no white flash before the intro" checked on a development build: Expo Go shows its own splash (FR-26, TC-FR26-06).

## New direction (2027-01-01)

Loobly is for Ireland, in Irish and English, with an optional discussion area and a toilet map. Target launch: 10 August 2027. The rules are in CLAUDE.md, the reasons in [ADR 0004](adr/0004-optional-accounts.md).

**Decisions**
- Logs stay on the phone and are never linked to an account. Login is only for the discussion area and for changing the map.
- Public topics and replies, read by logged-in members only. No private messages. Profiles have a nickname and a picture from a set.
- Age is the one onboarding question that can't be skipped.
- The discussion area and the map share a fifth tab, "Community", with a link to the map on Today.

**Still open**
- Who moderates, who checks the Irish, and which type of Google Play account.
- The map supplier. The proposal is MapLibre with Stadia's EU servers; it gets its own ADR.
- OpenStreetMap toilet data (share-alike licence).
- The new GitHub issues aren't created yet.

## Stage 11b: Insights redesign (2027-01-02, FR-15 #19, part of FR-16 #20)

**Built, not committed yet**
- Full-width Week/Month, a bar chart, heartburn days, average sleep, and "Gus spotted a pattern" on coral.
- "See those meals" opens a card for each meal with that tag (`app/pattern-meals.tsx`).
- "Hard" is now "Constipated" in the colour keys. "Days since your last logged poo" is gone.
- Stage review: 7 findings, all fixed. The reviewer hasn't seen the fixes, the coral card or the meals page.

**Decisions**
- Current design pictures are in `assets/redesign-v2/`. `assets/redesign/` is the old look: don't use it.
- Tony took out the line saying a pattern could be chance and isn't a diagnosis.
- "Large meal" and "Lay down" can be a pattern for heartburn only.

**Next:** phone test, commit, then Stage 13 (briefing first).

## Stage 12: Two languages (2027-01-02, EN-06, FR-30)

**Done**
- Every text a user sees or hears comes from `lib/i18n/en.ts` and `lib/i18n/ga.ts`: screens, errors, dates, badges, safety cards and TalkBack labels. The Irish is a draft (`docs/translations.md`).
- Loobly follows the phone's language if it's Irish or English, otherwise English. Settings (a link at the bottom of Today) has a switch: Match my phone, Gaeilge or English.
- A new error screen in both languages, with Retry.
- History: the arrows moved down beside the dates, so long Irish months fit on one line and the calendar doesn't jump.
- One new package: `expo-localization`. No database change.
- Tests: 1891 (was 1229). They fail if a text is missing in a language, is written straight into the code, or shows in English on an Irish screen. Phone test ✅, except TalkBack. Stage review: 9 findings, all fixed.

**Decisions**
- Standard Irish, speaking to one person. Whole sentences are translated, never glued together.
- `lib/` functions take `t` as their first argument and stay pure. Errors are kept as a text's key, so they change language too.
- The database stores codes; what the user typed stays as typed.

**Left over**
- A fluent speaker to approve the Irish, with safety wording checked twice. Questions for them are in `docs/translations.md`.
- Choosing Loobly's language in Android's own settings: Stage 13 (needs a development build).
- GitHub issues for EN-06 and FR-30 aren't created yet.

**Next:** Stage 11b, the Insights redesign, on its own branch.

Decided for it (2027-01-02): a day with "nothing passed" gets a very short coral bar in place of the ring; heartburn is shown as a number of days; one free food pattern now, with detailed reports in Pro later; "days since your last logged poo" goes, and its line in CLAUDE.md with it.

## Stage 11: Insights chart (2027-01-01, FR-15 #19)

**Done**
- Insights shows this week or this month: a dot for each kind of stool a day had, on a green band for the healthy types.
- "5 healthy days out of 6 logged", and "3 days since your last logged poo".
- No new packages and no database change. Two new read-only queries.
- Tests: 1229 (was 1171). Phone test ✅. Stage review: 4 low findings, all fixed.

**Decisions** (they differ from the wording in #19)
- Dots, not bars, as in the Big Gus design.
- Each kind of stool has its own average, so a hard and a loose one never add up to "healthy".
- Out of the days logged, not out of 7: unlogged isn't "no".
- "Nothing passed" is a ring at the Hard end. That day isn't healthy.

**Left over**
- The GP card for 3 days of diarrhoea (FR-17 #21) still isn't built, though the chart can now show those days.
- Heartburn days and average sleep from the design, and food patterns (FR-16 #20).

**Next:** Stage 12, two languages (briefing first).

## Redesign 2: Big Gus, light and dark (2027-01-01)

**Done**
- Every screen has the new look. Each has its own top colour, with Gus or a big picture as the star.
- Today: Gus says what's left in a full sentence. Four round buttons (Meals, Water, Heartburn, Mood) replace the tiles and the Daily goals card.
- Saved: this week as seven circles, with the streak and XP.
- History: each day is coloured by its stools, with a sign as well as the colour.
- New "Chest pain" option on Log heartburn. Ticking it shows when to call 112 or 999.
- No new packages and no change to the database tables. One new read-only query, for History's colours.
- Tests: 1171 (was 1105). Phone test ✅.

**Decisions** (made while testing)
- Water is counted in glasses, not litres. Tap the amount to remove a glass, remove all or change the goal.
- The chest pain warning shows only after ticking "Chest pain", not all the time. Tapping "No heartburn" next still saves that, but Saved keeps the warning, with a calm Gus and no XP shown.
- A day with several kinds of stool shows a stripe for each, never an average.
- History's title is the month alone, with the year in small text under it.
- The launch screen and intro are yellow #FFD23F.

**Fixed after the reviews and phone tests**
- Warning cards scroll into view when ticked (Blood, Black and the heartburn ones).
- Large text no longer splits mood names or calendar days. Today's log is fixed too (`logRow` in `lib/layout.ts`), checked on the phone.
- Today moves on by itself at midnight.
- An entry that can't be read for Edit says so, with Try again, instead of "deleted".
- The screen reader hears a failed "Remove a glass", and both warnings on an entry that has two.
- Log stool hides its form until the entry being edited has loaded, as Log heartburn does. Try again brings back the real entry.
- On both of those screens, the screen reader no longer asks for a choice that isn't on the screen.

**Left over**
- README pictures still show the Gold look.
- `CHANGELOG.md` needs catching up.
- Nothing opens Settings yet.

**Next:** the Insights charts (to confirm in its briefing).

## Stage 10: Badges (2027-01-01, FR-21 #25)

**Done**
- Insights lists eight badges: First log, All-rounder, 3, 7 and 30-day streak, and 100, 500 and 1,000 XP. Locked ones are grey with a padlock and show how far you've got.
- Saved shows "New badge: …" when that entry earned one, never beside a GP card.
- No database change and no new packages.
- Tests: 1105 (was 1053). Phone test ✅.

**Decisions**
- Badges are worked out from the live logs, never stored, so Undo and Delete take one back, like XP.
- They only reward logging, never a "good" stool, pooing more or drinking more.
- Streak badges use the longest streak ever, so a missed day never takes one away. One day ahead of today counts, so flying west doesn't lock one.
- A badge earned by a glass of water shows no message, to keep water quick.

**Left over**
- The charts on Insights (their own stage; they go above the badges).
- The badge sound comes with the sounds stage.

**Next:** to choose in its briefing. Suggested: the Insights charts, since the tab is open and the logs exist.

## Redesign: the Gold look, light and dark (2027-01-01)

**Done**
- Every screen restyled to `docs/REDESIGN.md`: new colours, flat pill buttons, cards, goals ring, floating bottom menu. Both colour sets live in `theme.ts`.
- A light/dark switch at the top of Today. Until the first tap the app matches the phone; after that it keeps the choice.
- No change to the database or to what is logged. No new packages.
- Tests: 1053 (was 991). Phone test ✅.

**Decisions** (made while testing, so they differ from the original spec)
- The main button is gold in light mode too, and "Log stool" scrolls with the page, under Gus.
- Each kind of log has its own colour: stool brown, meals gold, heartburn orange, water blue, mood mint. Red is only for warnings.
- The launch screen and intro are blue #7E9DC1 with near-black words (yellow since Big Gus).
- The water amount shows on its tile only, not in the Daily goals card.

**Left over**
- Nothing opens Settings (`app/settings.tsx`) since the switch replaced the gear. It needs a way in when there's more to set; that also brings back "Match my phone".
- Insights is only restyled: its charts are their own stage.
- Done: the README pictures have the new look. Built screens are real captures with made-up entries, in light and dark; planned screens, the website and the architecture picture are restyled designs. The Bristol, example day and flow pictures are redrawn in `docs/readme/`.

**Next:** badges (FR-21 #25).

## Stage 9b: Add a forgotten entry (2027-01-01)

**Done**
- History has "+ Add to this day": Stool, Meal, Heartburn or Mood for the chosen day. This finishes FR-29 (#63).
- Stool, meal and heartburn ask "When was it?" with the phone's own clock; LOG IT on a past meal too. Undo brings the day and time back.
- New package: `@react-native-community/datetimepicker`. No database change.
- Tests: 991 (was 932). Phone test ✅.

**Decisions**
- No time is ever guessed: saving waits until one is chosen, and a future time is refused.
- Mood asks for no time. On a past day it's stored at midday, and a day that has one opens that one.
- Filling in a missed day joins a broken streak back together.

**Left over**
- Adding water to a past day, and changing the time of a saved entry (delete it and add it again).
- The clock uses the phone's own colours; Loobly's need a development build.

**Next:** badges (FR-21 #25).

## Stage 9a: History (2027-01-01)

**Done**
- The Log tab is now History: this week or a month, a dot for each kind of log, and the chosen day's water total and entries with Edit and Delete.
- Today and History share one entry list (`components/DayLog.tsx`).
- A past day's check-in shows its day and asks "Moved that day?" and "Sleep the night before".
- From the last review: the heartburn buttons stack at very large font sizes, and the space under the menu has a test.
- Tests: 932 (was 879). Phone test ✅.

**Decisions**
- Today stays about today only. New logs start from Today.
- Dots only mean "something was logged", never good or bad.
- A past day's water is view-only for now. Weeks and months change with buttons; swiping can come later.

**Left over**
- If a delete fails just as you change day, no error shows (the entry is still there). Very rare, so accepted.
- Done in the redesign: the README's Log stool flow is a new picture that starts at Today (`docs/readme/flow.svg`).

**Next:** 9b, add a forgotten entry to a past day, with its own time. Then badges (FR-21 #25).

## Stage 8 — Streaks and XP (done 2026-12-31, FR-13 #17, part of FR-14 #18)

- **Today:** the flame and star show the real streak and total XP (`hooks/useProgress.ts`, `components/TodayParts.tsx`). They change after a log, Undo, Delete or a glass of water.
- **Saved:** STREAK and XP EARNED tiles (`components/RewardTiles.tsx`) pop in after every new log, never beside a GP card.
- **Nothing is stored:** both are worked out from the live logs (`getProgress` in `db/db.ts`, `lib/streak.ts`, `lib/xp.ts`), so there's no migration.
- **The git approval hook is removed** (Tony's choice: it asked too often). The rule in CLAUDE.md still applies: no commit, push or pull without Tony's word.
- Tests: 864 (was 811). Phone tests ✅, including the large font size (TC-FR13-08). Stage review + bug fixer: 3 low findings (stats bar with a large font, "Try again" for water, two missing tests), all fixed.

**Decisions**
- A day with nothing logged yet doesn't break the streak until it's over. Any log keeps it, including water, "No heartburn" and "Tried, nothing passed".
- 10 XP for each stool, meal, heartburn log and check-in; changing an entry earns nothing. Water gives 10 XP once a day, not per glass, so the app never rewards drinking more and more.
- Numbers that can't be read show "–", never 0. Logs from before this stage count.

**Left over**
- Badges and the badge line on Saved (FR-21 #25), streak milestone celebrations, and sounds.

**Fixes afterwards (#60 and follow-ups, 2026-12-31)**
- Streak, XP and water always share one line and one size (`lib/statsBar.ts`). They grow with the phone's font size until the line is full. This is the one exception to the "let text wrap" rule (Tony's choice).
- Accepted: on narrow phones the numbers drop from 24 to 16 when 24 only just doesn't fit, because only type-scale sizes are used.
- The README pictures have no intros any more, only loops that never stop (Gus hops and waves, tiles press and bars refill in turn). GitHub starts them when the page loads, so an intro was over before anyone scrolled to it.
- Saved's STREAK and XP EARNED tiles are one solid colour with a white panel set in: white no longer shows through at the corners.
- Tests: 879.

**README refresh** (same pull request as Stage 8): new structure, three animated pictures in `docs/readme/` (still with Reduce Motion), and corrected facts (the app exists, encryption comes with the release build, planned features are listed apart). Real phone screenshots can replace the mockups later.

**Next:** to choose in its briefing.

## Stage 7b — Daily mood check-in (done 2026-12-31, FR-04 #8)

- **Check-in** (`app/check-in.tsx`, `lib/checkIn.ts`, `components/MoodOption.tsx`, `components/SleepStepper.tsx`): five faces, stress 1–5, sleep in half hours (0–24), and None / Walk / Workout. Only the mood is needed.
- **One per local day:** the Mood tile reopens today's check-in; DONE changes it and goes back. A new one opens Saved (Undo works). Migration v9: `check_in_log`, with a unique index on the local day (deleted rows don't count).
- **Today:** the Mood tile and mood goal (0/1, 1/1) are real; the check-in is in the timeline with Edit and Delete. **"Delete this check-in"** is on the check-in screen too (asked for in the phone test).
- **Log tab:** Log heartburn (missing since Stage 6) and Mood check-in buttons.
- **No second copy of a log screen** (`app/_layout.tsx`): a fast double tap could stack two, and the older one could blank today's check-in or log twice. Check-in: one copy; stool, meal, heartburn: one new form, and one edit form per entry.
- Tests: 811 (was 736). Phone tests ✅. Stage review + bug fixer: 1 medium and 7 low findings, all fixed.

**Decisions**
- A skipped answer is NULL, never 0 or "none" (`docs/data-model.md`). Sleep starts at "–"; the first tap gives 7 h, Clear removes it.
- Stress is berry, not the wireframe's red: brick is for warnings only. No progress bar on a one-screen form.
- Changing a check-in skips Saved: Undo there would remove the whole day's check-in.
- Gus cheers for Okay, Good and Great; for Awful and Meh he's calm, with a kind sentence and no advice.
- A new check-in from the Mood tile belongs to the day DONE is tapped (one added from History keeps the day picked there); a changed one stays on its day, even after midnight.

**Left over**
- Insights doesn't use check-ins yet (mood, stress and sleep beside gut days).

**Next:** to choose in its briefing. Suggested: streaks and XP (FR-13 #17), since the main log types (stool, meal, heartburn, water, mood) now exist.

## Stage 7d — Meals need their contents + Gus cheers on Saved (done 2026-12-31, #56 FR-02 #6, FR-14 #18)

- **Meals need their contents** (`lib/meal.ts`, `app/log-meal.tsx`): SAVE MEAL needs a meal type and at least one food or drink tag. "Dinner" alone, a description alone, or only "Large meal" / "Lay down within 3 hours after" can't be saved.
  - New chip **"None of these"** for plain meals. It and the food tags clear each other; "Large meal" and "Lay down" aren't affected. Away from the form it reads **"Nothing listed"** (Today, favourites, TalkBack).
  - One shared check, `hasContentTag()`, for SAVE MEAL, LOG IT and Insights.
  - The description box is "Describe it (optional)" again; favourites are unchanged.
  - Old favourites and recent meals with no food tag: **LOG IT fills the form** and scrolls to the tags, and nothing is saved until a tag is ticked.
- **Insights** (`lib/insights/triggers.ts`): a meal with no food/drink tag is unknown and left out. "None of these" counts as a known meal but never shows as a tag of its own.
- **A greyed SAVE always does something you can see** (`ChunkyButton` `onPressDisabled`): Log meal scrolls to the meal types, then to the tags; Log stool scrolls to the stool types. TalkBack still hears it as disabled. The grey hint lines above SAVE on Log stool and Log meal were removed (Tony's change).
- **Gus cheers on Saved** (`app/saved.tsx`, `components/Mascot.tsx`): after a stool, a meal or "No heartburn", Gus jumps (crouch, squash, arms swing ±15°, sprout settles), 10 confetti pieces and one success buzz. Calm Gus, no confetti and no buzz with a red flag or a heartburn episode. CONTINUE and Undo work straight away. Reduce Motion: no jump or confetti, the buzz stays. The water-goal popup's Gus swings his arms too now.
- Tests: 734 (was 705). Phone tests ✅. Stage review + bug fixer: 2 medium (LOG IT skipping the rule; Insights counting "Large meal"-only meals) and 5 low findings, all fixed but one (below). Re-check: no other problems.

**Decisions**
- Only food/drink tags (or "None of these") count as the contents; a description doesn't (#56).
- The Saved cheer stays short (under a second), not 5 seconds: Saved is the most-seen screen (CLAUDE.md Motion).
- Format-on-save is off for this project (`.vscode/settings.json`, local only): the project has no Prettier settings, so a formatter rewrote whole files to double quotes.

**Left over**
- LOG IT on an old favourite with no food tag replaces choices already made on the form, without asking (rare; left for now).
- STREAK and XP tiles on Saved come with streaks and XP.
- Food barcode scanning: #55 (Pro, later; needs a network/privacy decision).
- Projects board: needs `gh auth refresh -s project` before cards can be moved.

**Next:** Stage 7b — mood check-in (to confirm in its briefing).

## Stage 7c — Water goal and goal-reached popup (done 2026-12-31, #53, FR-05 #9 / FR-13 #17)

- **Your own goal** (`components/WaterGoalSheet.tsx`, `hooks/useWaterGoal.ts`): the water row in Daily goals says **"Set your water goal"** and opens a picker: 1–4 L in 250 ml steps, default 2 L, with "If a doctor has told you how much to drink, follow their advice." The app never suggests an amount. Saved on the phone (migration v8: `user_profile.water_goal_ml`). Today waits for the goal; if it can't be read, the row shows "Drink water" with "–".
- **Goal-reached popup** (`components/GoalCelebration.tsx`, `components/Confetti.tsx`): the + that takes today's total to the goal shows cheering Gus (crouch, jump, squash, sprout settles after him: new Mascot `cheer` animation), 10 confetti pieces, "Well done! You've hit your water goal!", the amount and a success buzz. The screen behind dims; Thanks, a tap outside or Back closes it.
  - Once per local day (`user_profile.water_goal_celebrated_on`). Saving a *different* goal lets it show again.
  - Reduce Motion: no jump or confetti. TalkBack reads the message and the button.
- **"Add another glass?"** starts at your goal + 2 L, never below 4 L.
- Tests: 694 (was 634). Phone test ✅. Stage review + bug fixer: 5 findings, all fixed; re-checks found small doc/test gaps and one more double-popup case (goal unread, then saved), all fixed.

**Decisions**
- The goal is set by tapping its row now; Settings will open the same picker later.
- Once a day *per goal*: saving the same goal (including 2 L when none was ever set) keeps "celebrated today".
- A goal that can't be read shows "–", not a guessed 2 L, and turns off the popup and the question.
- No sound yet: the goal chime comes with the sounds stage.
- GitHub: #3 closed; #4 and #33 moved to Sprint 4 (they need a development build); #53 in Sprint 3.

**Left over**
- The Saved screen can reuse the confetti and the cheer when its celebration is built.
- TalkBack check on a real phone (Before release).
- Changing the goal from Settings, when Settings exists.

**Next:** Stage 7b — mood check-in (to confirm in its briefing).

## Stage 7 — Water, Today layout, Gus's idle animation, first-launch intro (done 2026-12-30, FR-05 #9, FR-12/FR-13, FR-26 #33)

- **Water** (`lib/water.ts`, `hooks/useTodayWater.ts`, `components/WaterControls.tsx`, `components/QuickLogButton.tsx`): the **+ Glass of water** tile adds a 250 ml glass straight away, then saves (a failed save rolls back and says so); the tick and pulse follow only a save that worked. A **−** in the tile's corner removes today's newest glass, any time; a long press offers "Remove all water today" (asks first). Soft delete only. Never a made-up total: an unknown total is read after saving; a late read is thrown away; after midnight the total is re-read; − reads the real total after removing; fast − taps are queued.
- **Goal, not a limit:** past 2 L the goal row stays short ("2.25 L / 2 L") and is ticked as done; from 4 L each whole litre asks "Add another glass?" first.
- **Today in the wireframe layout** (`components/TodayParts.tsx`, `components/LogTile.tsx`): stats bar, Gus with a speech bubble, Daily goals (stool 1, meals 3, water 2 L, mood), solid log tiles (Stool, Meal, Heartburn, Mood placeholder, + Glass of water), habit chips placeholder, timeline. Placeholders are dimmed, not tappable, and say "not built yet"; unknown numbers show "–". Tiles wrap at 360 dp instead of squashing. Today reloads when the app comes back from the background, and fades in once when everything has loaded.
- **Red flags on Today:** no GP card and no GP words; a flagged entry shows a small brick triangle after its symptoms (TalkBack reads the GP sentence). The card shows live on the Log stool form (Blood or Black) and on the heartburn form, and on Saved.
- **Gus** (`components/Mascot.tsx`): flat ground shadow; idle animation on Today (drop-in with squash and stretch, bob, sprout sway that settles after him, blink); an `intro` animation (drop from high up, light buzz on landing, two waves). Still with Reduce Motion. One Reduce Motion hook for the whole app (`hooks/useReduceMotion.ts`).
- **First-launch intro** (`app/intro.tsx`, `components/Wordmark.tsx`, `lib/launch.ts`): screen 1 Gus drops in and waves on olive; screen 2 Gus shrinks up from the same spot, "Loobly" pops in, "Get to know your gut"; then a 0.4 s fade to the page colour and into Today. Once only (migration v7: `user_profile.intro_seen_at`). Tap skips; Reduce Motion: screen 2 still for 1 s. Dev gallery can replay or reset it.
- **Heartburn form tweaks:** the chest-pain line is last on the form, in small text; the "Pick 1–5" hint is gone.
- Removed: the water Undo toast (`components/UndoToast.tsx`). New package: `expo-haptics` (approved in the briefing). Jest stand-in for Reanimated: `tests/setup/reanimated.js`.
- Tests: 618 (was 520). Phone test ✅. Stage review + bug fixer: all findings fixed; two re-checks.

**Decisions**
- No Undo toast for water: − (any time) and long-press "Remove all" instead (CLAUDE.md Undo rule updated).
- Today follows the wireframe: solid tiles in each log type's colour (CLAUDE.md design principle exception added).
- GP card off Today (it repeated on every visit); a triangle on the entry instead. Live GP card on the stool form, so an edit (which goes back to Today) still sees it. Replaces Stage 6's "No live GP card on the form".
- Chest-pain line: was pinned in the footer at body size (Stage 6), then under "When did it start?", now last on the form in small ink text. It may need a scroll to see; CLAUDE.md only says the screen always shows it.
- 2 L is a goal, not a cap; a question from 4 L stops accidental taps.
- Mood goal shows "–" until check-ins exist (no made-up 0).
- Intro goes to Today until onboarding exists; native splash waits for a development build.
- Small phones (360 dp): Heartburn wraps to its own row rather than squeezing three tiles.

**Left over**
- FR-17 Scenario 2 (diarrhoea 3 days in a row) needs its own place on Today.
- Log stool and Log meal still show a grey "what's missing" line above SAVE: keep or remove like heartburn?
- Streak, XP and habit chips are placeholders (later stages).
- Native splash and the first-launch flash check: development build (Before release).
- AI decisions 1 and 4 still deferred.

**Next:** Stage 7b — mood check-in (to confirm in its briefing).

## Stage 6 — Log heartburn or no heartburn (done 2026-12-29, FR-03 #7)

- `app/log-reflux.tsx`: "Heartburn or reflux?", how bad (1–5 flames, pick one; the word shows beside "How bad?"), then *What did you feel?*, *When did it start?*, *Anything help?* chips (mustard). Pinned footer: hint, the chest-pain 112/999 line, NO HEARTBURN (outline), SAVE (solid).
- NO HEARTBURN saves severity 0, no tags (logs the day, never an episode); with choices picked it asks "Save no heartburn instead?" first.
- Trouble swallowing or Vomiting → "Contact your GP soon" card on Saved and Today; calm Gus. Gus cheers only for "No heartburn".
- Saved (`kind=reflux`), Undo pre-fill, Edit and Delete on Today, Discard prompt: same as meals. Today: LOG HEARTBURN (outline); `listDayEntries` merges three lists (stable sort), each with its own Try again.
- Migration v5: `reflux_log` (severity 0–5 CHECK) + `reflux_tag` (symptoms, start and help in one table; names in `lib/reflux.ts`).
- Type scale (new CLAUDE.md rule): `typeScale` in `theme.ts`, `AppText` `variant` (default body); every screen switched; guard test. MealPickRow no longer cuts text off.
- New: `lib/reflux.ts`, `components/SeverityOption.tsx`, `components/ChestPainNotice.tsx`. Tests: 520 (was 460). Phone test ✅. Stage review: 5 minor fixed, re-check clean.

**Decisions**
- Food triggers stay on Log meal only; Insights links them to heartburn in the 3 hours after a meal. Nothing is asked twice.
- NO HEARTBURN asks first instead of being disabled (a picked severity can't be un-picked).
- Footer buttons side by side, like Log stool (changed 2026-12-31, Tony's choice; they were stacked). "NO HEARTBURN" gets the wider share, so it fits on one line at 360dp.
- Big buttons (SAVE, CONTINUE and the one beside SAVE) are 54dp tall, as in the wireframes (2026-12-31; SAVE was 60, "TRIED, NOTHING PASSED" about 83). The label beside SAVE uses the small text size.
- Chest-pain line pinned in the footer, at body size (stage review): always on screen, never the hardest text to read.
- All heartburn chips mustard (the wireframe's terracotta and teal had no meaning).
- "Nothing" helped is labelled "Nothing helped": Today lists tags without their headings.
- Section headings use body size in black (the type scale has no step between body and title).
- No live GP card on the form; it shows after SAVE, like Log stool.

**Left over**
- Section headings may feel weak at body size: revisit if needed (would change the type scale rule).
- Insights' episode counter needs its own "severity 0 isn't an episode" test when it's built.
- CHANGELOG isn't kept per feature yet (only project setup is listed): decide whether to start.
- Still open: `app.json` `allowBackup` before release, support email, Dependabot alerts; Accessibility Scanner and TalkBack on a development build; Log stool's blank Undo pre-fill on a failed read.

**Next:** Stage 7 — check-in and water (to confirm in its briefing).

## Stage 5b — Meal favourites and recent meals (done 2026-12-29, FR-02 #6 Scenario 2)

- Log meal (new logs only) shows **Your favourites** and **Recent meals** at the top, 3 each, each row with **LOG IT** (outline) and a small link: Remove (favourites) or Save as favourite (recent). LOG IT logs it straight away and opens Saved (Undo works). Then a "Log a new meal" heading over the form.
- Recent meals = the newest of each different meal logged with a description (same name in any case, type and tags = one), not undone, not already a favourite. No table: a window query over `meal_log` (`SQL.listRecentMeals`).
- "Save as a favourite too" chip once there's a description (its name); saved in the meal's transaction.
- Migration v4: `meal_favourite` + `meal_favourite_tag`. A favourite is a template: logging copies it into a new meal, so past meals never change. Remove = soft delete.
- Clear "why is SAVE grey?" feedback: "Which meal was it?" heading, and a hint line above SAVE MEAL and above Log stool's SAVE (user feedback).
- `components/MealPickRow.tsx` (new). Tests: 460 (was 425). Phone test ✅. Stage review run (new rule): 1 warning + 5 minor fixed, re-check: 3 minor fixed.

**Decisions**
- One tap logs straight away (Saved + Undo catch mistakes) rather than filling the form.
- Favourites and recent meals at the top (most-used first), not at the bottom as in the wireframe.
- Recent meals added after the phone test: a favourites list that only fills when you remember to tick a chip was too weak (user feedback).
- 3 per list so the form stays close on a 360×780 phone.
- Favourites match on name (any case) + meal type: "Toast · Breakfast" and "Toast · Snack" are separate; nothing is overwritten unseen.
- Meals without a description can't be reused (nothing to call them).
- List changes (Save as favourite, Remove) lock the screen like SAVE: one all-or-nothing save at a time.
- No meal-type guess from the time of day (it would save wrong types silently).

**Left over**
- Renaming a favourite; "show all" if someone wants more than 3. Log stool's Undo pre-fill still shows a blank form if its read fails (from before Stage 5).
- Still open: `app.json` `allowBackup` before release, support email, Dependabot alerts; Accessibility Scanner and TalkBack on a development build.


## Stage 5 — Log a meal with food tags (done 2026-12-27, FR-02 #6 Scenarios 1 and 3)

- `app/log-meal.tsx`: "What did you eat?", meal type (pick one: Breakfast / Lunch / Dinner / Snack), optional description (max 200), tags in two sections, pinned SAVE MEAL (off until a type is picked). Same Discard, Undo pre-fill (`?undoneId=`) and Edit (`?editId=`) rules as Log stool.
- Tags (`lib/meal.ts`): "What was in it? (food and drink)" = the wireframe's 16; "Anything else about this meal?" = Large meal and Lay down within 3 hours after (reflux triggers, Scenario 3).
- Migration v3: `meal_log` (log-table rule) + `meal_tag` (one row per tag, primary key stops duplicates). Meal and tags saved in one transaction; edit replaces tags in one transaction.
- Saved takes `kind=meal` ("Lunch saved."); Undo reopens Log meal pre-filled.
- Today: LOG A MEAL (outline) under LOG A STOOL; stools and meals in one timeline (`listDayEntries`, merge of two sorted lists), Edit and Delete for both. Log tab: "Log a meal".
- `Chip` gained `role="radio"` for pick-one groups. Test database supports transactions.
- Tests: 418 (was 376). Phone test ✅.

**Decisions**
- Meals before heartburn (heartburn insights need meals). Favourites split into Stage 5b.
- LOG A MEAL is an outline button: one solid button per screen.
- Tag names checked in app code (no CHECK, no migration for new foods); unknown tags from a newer version are skipped.
- Edit replaces `meal_tag` rows (a list attached to the meal, not log entries); `meal_log` rows are only soft-deleted.
- Large meal and lying down sit under their own heading: they describe the meal, not what was in it (user feedback).
- All 18 tags show until onboarding can hide them by diet.

**Left over**
- Favourites (Stage 5b). Hiding tags by diet (onboarding). Adding your own tags (not planned yet).
- Still open: `app.json` `allowBackup` before release, support email, Dependabot alerts; Accessibility Scanner and TalkBack on a development build.

**Next:** Stage 5b — meal favourites.

## Stage 4 — Today timeline (done 2026-12-26, FR-12 #16 first part; FR-06 #10 Scenario 2)

- Today (`app/(tabs)/index.tsx`) is the home screen: Gus with a full sentence from today's count, one solid LOG A STOOL, the GP card while any of today's entries has blood or black, and today's timeline (newest first).
- `components/TimelineItem.tsx`: time, Bristol drawing, type and zone, symptoms, Edit and Delete (outline). TalkBack reads each row as one sentence; Edit/Delete name their entry.
- Edit reuses Log stool with `?editId=` ("Change this entry"): SAVE runs `updateStool` (same time and offset, no new row) and goes back to Today without Saved. Unchanged form closes straight away; a changed one asks "Discard this log?". An undone or unknown entry can't be edited.
- Delete: "Delete this entry?" (Keep it / Delete) → soft delete, list reloads.
- `lib/today.ts`: `dayRange`, `timeLabel`, `entryText`, `todayGreeting`. `SYMPTOM_LABEL` and `sameForm` in `lib/stool.ts`.
- `db/`: `listStoolsForDay` (UTC range + `LOCAL_DAY_SQL`, uses the index) and `updateStool` (`WHERE deleted_at IS NULL`).
- Component gallery moved to `app/gallery.tsx` (development only; a release build redirects home).
- Tests: 376 (was 344). Phone test ✅ (log, edit, delete, GP card, scrolling).

**Decisions**
- Only working buttons on Today: Meal, Heartburn, Mood and Water join in their own stages.
- No editing of the time (no backdating) for now.
- Delete uses a confirm dialog; the 5-second Undo toast still comes with + Water.
- Today lists only the current local day; earlier days are in History (Stage 9a).

**Left over**
- Accessibility Scanner and TalkBack pass on a development build (TC-FR12-03).
- Possible tidy-up: compact rows with a tap menu instead of two buttons per entry, if the list feels heavy with many entries.
- Streak, XP, water and daily goals (rest of FR-12) with FR-13 and FR-05.
- Still open: `app.json` `allowBackup` before release, support email, Dependabot alerts.

**Next:** Stage 5, confirmed in its briefing.

## Stage 3b — Data quality (done 2026-12-26, EN-05)

- Migration v2: `stool_log.utc_offset_min` (minutes ahead of UTC at `logged_at`, −720 to 840). Existing rows kept with NULL, read as UTC (all made in Irish winter).
- `lib/localDay.ts` (`offsetMinutesAt`, `localDay`, `daysBetween`, `addDays`) and `LOCAL_DAY_SQL` in `db/queries.ts`; a test checks they agree. Never group by `date(logged_at)`.
- `lib/insights/`: `heartburnTriggerStats`, `looseStoolTriggerStats`, `daysSinceLastLoggedPoo` + `lastPooCopy`, over plain facts (`MealFact`, `RefluxFact`, `StoolFact`). Not wired to any screen yet.
- `SQL.lastLoggedPooDay` ready for Insights.
- Schema convention test: every table with `logged_at` has `id`, `utc_offset_min`, `created_at`, `updated_at`, `deleted_at`.
- Docs: `docs/data-model.md` (new), CLAUDE.md data rules and "last logged poo" wording, architecture, RTM EN-05 (TC-EN05-01…10), support notes.
- Tests: 343 (was 278). Phone test ✅: schema v2, same count, log/Saved/Undo work.

**Decisions**
- Scope A: insight rules built now as tested pure functions.
- Heartburn window 3h, `(meal, meal + 3h]`; "No heartburn" (severity 0) logs the day; a meal counts as "no heartburn" only if every local day its window touches is logged.
- Loose stools: a stool with no meals logged in its window is left out; each stool counts once.
- Minimum 5 per side; rate `null` when n = 0.
- Transit window option 4: Fast 6–36h / Average 6–48h / Slow 12–72h, default Slow if the gut baseline is constipated, else Average; changeable in Settings.
- `profile_history`: designed (append-only, `effective_from`), built with onboarding.

**Left over**
- Wire facts from the DB when meal, reflux and Insights are built; build the transit setting with onboarding/Settings.
- Decide whether Medicines' own start/stop dates replace `profile_history.medicines`.
- Still open from Stage 3: `app.json` `allowBackup` before release, support email, Dependabot alerts, `assets/loobly-wireframes/` commit-or-ignore.

**Next:** Stage 4 — Today timeline (edit/delete past entries, FR-06 Scenario 2).

## Stage 3 — Log stool + Saved + Undo (done 2026-12-26, FR-01 #5; parts of EN-03 #3, FR-06 #10, FR-17 #21)

Tested on phone in Expo Go: X and Android Back close an untouched Log stool without saving; with choices picked they ask "Discard this log?" (Keep editing keeps every choice, Back over the dialog = Keep editing, Discard saves nothing); SAVE opens Saved with no dialog; "Tried, nothing passed" with Straining saves; SAVE visible without scrolling at 412×892 and in the browser at 360×780 (dialog fits too); Undo lowers the count and reopens the form pre-filled (and asks before leaving it); Blood shows the GP card with calm Gus and no sound.

**Done**
- `app/log-stool.tsx` (modal): Bristol 1–7 picker, symptom chips, SAVE (disabled until a type is picked, double-tap safe), TRIED, NOTHING PASSED. Opened with `?undoneId=` it pre-fills from the undone entry. Leaving with unsaved choices asks first (`usePreventRemove` from expo-router).
- `app/saved.tsx` (modal, no swipe-dismiss): Gus + full-sentence message per zone, GP card for blood/black, CONTINUE, "Logged by mistake? Undo".
- Log tab: one "Log a stool" button.
- `components/`: BristolIcon, BristolOption (radio, "Type N: label, zone"), GpCard, ConfirmDialog (reusable; safe choice is the solid olive button, Android Back = cancel).
- `lib/bristol.ts` (scale as data, zones, colours), `lib/stool.ts` (`StoolForm`, `toNewStool`, `hasRedFlag`, `hasUnsavedChoices`, `savedCopy`), `lib/params.ts` (`oneParam`).
- `db/`: `getStool(id)` (returns undone entries too, marked `deleted`), `stoolFromRow`.
- `theme.ts`: `brick` chip tone (red flags only), `scrim` (dialog background, ink at 50%, no blur).
- `tests/integration/log-stool.test.tsx` + `tests/helpers/nodeSqliteDb.ts`: real screens on real SQLite (Node); the fake router respects the discard guard.
- Tests: 278 (was 141).
- RTM: FR-01, FR-06, FR-17 sections; EN-03 gains TC-EN03-04/05; TC-EN03-02 now automated.
- PR #42 review fixes (CodeRabbit): Saved reads live entries only (`getLiveStool`) and goes back to the tabs for an unknown or undone id; the GP card no longer depends on that read (Log stool passes `redFlag=1`) and Gus never cheers while the result is unknown; CONTINUE is disabled once Undo starts; the Undo pre-fill copies only an undone entry and asks before closing even when it's empty; the Log tab scrolls. Round 2: X/Back are ignored during a save (`leaveDecision` in `lib/stool.ts`) and Back is held during Undo, so a failure's error and retry are never lost; 4 more text/background pairs in the contrast test.

**Decisions**
- X and Back = cancel: only SAVE writes. With unsaved choices they ask "Discard this log?" first; an untouched form closes at once. An Undo pre-fill counts as unsaved.
- Our own `ConfirmDialog`, not Android's `Alert` (Alert does nothing on web, looks off-brand, can't be tested).
- SAVE calls `disablePrevention()` right before leaving, so the guard never blocks a save.
- Undo on Saved = soft delete, then reopen Log stool pre-filled; a late pre-fill never overwrites taps the user already made.
- Saved shows no streak/XP/badge cards or confetti yet (no made-up numbers); they come with streaks and XP.
- Saved after a red flag: heading "Logged." and calm Gus, never cheering.
- Route params always go through `oneParam()`; no usable id → back to the tabs.
- RNTL 14 has no `UNSAFE_` queries: give a component a `testID` and fire events on it directly.

**Left over**
- 5-second Undo toast: comes with the first quick log (+ Water).
- FR-06 Scenario 2 (edit/delete from Today timeline): Stage 4.
- FR-17 Scenarios 2–3 (diarrhoea 3 days, heartburn 3+ weeks): with pattern checks.
- Sounds/haptics on save: sounds stage.
- Meal and heartburn logs should reuse `ConfirmDialog` + `usePreventRemove` the same way.

**Next:** Stage 3b — data quality (EN-05). Then Stage 4 — Today timeline.
## Stage 2 — Database (done 2026-12-24, EN-04 #4)

Tested on phone in Expo Go: splash then gallery, Database card "Ready · schema v1 · 0 stool entries", fake-data button adds entries, count unchanged after fully closing and reopening Expo Go, no red errors in the terminal. Browser preview also works (data survives a page reload).

**Done**
- Installed `expo-sqlite`, `expo-secure-store`, `expo-crypto` (their config plugins were added to `app.json`).
- `db/schema.sql` (readable schema) and `db/migrations.ts` (version 1): `stool_log` with Bristol 1–7, `passed` (CHECK ties Bristol to passed), straining/pain/urgency/blood/mucus/black, note, created/updated/deleted_at, and a partial index on live rows.
- `db/queries.ts` (all SQL text), `db/db.ts` (`initDatabase`, `insertStool`, `softDeleteStool`, `countLiveStools`, `getSchemaVersion`, `isEncrypted`), `db/key.ts` (256-bit key in SecureStore), `db/seed.ts` (dev-only fake data).
- `lib/migrate.ts`, `lib/hex.ts`, `lib/stool.ts` (`NewStool` union), `lib/seedStools.ts`.
- `app/_layout.tsx`: splash waits for fonts and the database (`SQLiteProvider` + Suspense); on a DB error the splash hides so the error screen shows.
- Gallery: temporary Database card with "Add 14 days of fake data" (dev only).
- `metro.config.js`: lets the browser preview bundle SQLite's `.wasm`.
- Tests: 141 (new: migrations, hex, seed data, a schema test that runs our real SQL in Node's built-in SQLite, and an RTM check).
- `docs/rtm.md`: the Requirements Traceability Matrix, created (it was planned in the SRS but never made). Backfilled EN-01 to EN-04; acceptance tests now start with their `TC-` ID; `scripts/__tests__/rtm.test.js` fails CI if the RTM and the tests disagree. `docs/testing.md` updated.

**Decisions**
- Encryption code is written now, but SQLCipher only works in a development build (not Expo Go or web). Until then development runs unencrypted with fake data only; a release build refuses to start without encryption.
- Only `stool_log` for now; each later stage adds its tables as a new migration (append-only, never edit old ones).
- Migrations run with `withTransactionAsync`, not `withExclusiveTransactionAsync` (that opens a second connection without the key).
- `db/schema.sql` is for humans; a test proves it matches the migrations.
- Fake data comes from a button (not automatic), so empty states can still be tested. Seed data never sets red flags.
- The repo's `docs/rtm.md` is the main RTM; every stage adds its rows before the PR.
- The schema test loads Node's types with `/// <reference types="node" />` (`@types/node` is already installed through Expo's tooling).

**Left over**
- EN-04 Scenario 3 (a copied DB can't be read without the key) needs a development build with `useSQLCipher: true`; the dev database is recreated then. Issue #4 stays open until it's tested.
- npm reports `@parcel/watcher` has an unapproved install script; left unapproved (not needed).

**Next:** Stage 3 — Log stool + Saved screen + Undo toast (FR-01 #5).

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
- ~~Tab bar still uses Material icons.~~ Done 2026-12-31: the pack's own coloured icons, no labels, and a tinted box round the open tab, as in the wireframes (`components/TabButton.tsx`). TalkBack still reads the names.
- Wireframe clashes to settle later: cream background (use off-white), Today's 3+2 icon tiles (slop #14), "Type 1 · Hard lumps" dot separator.
- Haptics on button press: sounds-and-haptics stage.

**Next:** Stage 2 — database.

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
