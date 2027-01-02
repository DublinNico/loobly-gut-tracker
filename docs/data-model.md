# Data model and insight counting rules

The rules every table and every insight follows, so the numbers Loobly shows are honest. Set in Stage 3b (EN-05). `db/schema.sql` is the current shape of the tables; this file explains the rules behind them and designs tables that aren't built yet.

## Columns every log table has

A *log table* is one with a `logged_at` column (stool, meals, heartburn, check-in, water, drinks/smoking, medicine doses).

| Column | Type | Why |
|---|---|---|
| `id` | TEXT, UUID made on the phone | Undo and edits need a stable id |
| `logged_at` | TEXT, ISO 8601 UTC | When it happened: the moment SAVE is pressed, or the day and time picked with "+ Add to this day" in History (Stage 9b). A past day's check-in is stored at midday. `created_at` is when it was typed in |
| `utc_offset_min` | INTEGER, −720 to 840, nullable | Minutes the phone was ahead of UTC **at `logged_at`** (Dublin winter 0, summer +60). Gives the user's local day |
| `created_at` | TEXT, ISO 8601 UTC | When the row was saved |
| `updated_at` | TEXT, ISO 8601 UTC | Last edit or undo |
| `deleted_at` | TEXT, nullable | Undo = soft delete; never `DELETE` |

`db/__tests__/schema.test.ts` (TC-EN05-09) fails CI if any table with `logged_at` is missing one of these. `water_log`, `consumption_log` and `medication_dose` get them when they're built.

## The local day

- Times are stored in UTC, but days are the user's own: "today", streaks, "logged days".
- **Local day = date of (`logged_at` + `utc_offset_min` minutes).** Local 00:00:00 starts the new day.
- In code: `localDay()` in `lib/localDay.ts`. In SQL: `LOCAL_DAY_SQL` in `db/queries.ts`. Never `date(logged_at)` on its own. A test checks both agree row by row.
- The offset is taken at `logged_at`, not "now". For an entry added to a past day they differ: one from before a clocks-change gets that day's offset (`lib/backdate.ts`).
- It never changes afterwards: a trip abroad doesn't move old entries to another day.
- `NULL` = UTC. Only stool rows saved before migration v2 have it; they were all made in Ireland in winter (UTC+0), so it's correct.

## Meals (Stage 5)

- `meal_log`: one row per meal; follows the log-table rule. `meal_type` is breakfast, lunch, dinner or snack (CHECK). `description` is optional (trimmed, max 200 characters, blank = NULL).
- `meal_tag`: one row per tag (`meal_id`, `tag`); the primary key stops the same tag twice on one meal. No CHECK on `tag`: the allowed keys live in `MEAL_TAGS` (`lib/meal.ts`), so a new food needs no migration. Never rename a key once released; change only its label. Tags the app doesn't know (from a newer version) are skipped when read.
- Tags: dairy, gluten, spicy, fried/fatty, alcohol, caffeine, high-fibre, onion/garlic, beans/lentils, sweeteners, processed, fruit, chocolate, citrus/tomato, fizzy drinks, mint, **large meal**, **lay down within 3 hours after** (the last two are reflux triggers, FR-02 Scenario 3; Log meal shows them under their own heading, "Anything else about this meal?", because they describe the meal, not what was in it).
- A meal and its tags are saved in one transaction (all or nothing).
- Editing replaces a meal's `meal_tag` rows (delete + insert, one transaction). They're a list attached to the meal, not log entries; the `meal_log` row itself is never deleted, only soft-deleted.
- Undo and Delete soft-delete the `meal_log` row and keep its tags, so Undo's pre-fill can copy them.

## Meal favourites (Stage 5b)

- `meal_favourite` (`id`, `name`, `meal_type`, `created_at`, `updated_at`, `last_used_at`, `deleted_at`) and `meal_favourite_tag` (`favourite_id`, `tag`, primary key on both).
- A favourite is a **template, not a log**: no `logged_at` or `utc_offset_min`, and it's never counted in insights. Logging one **copies** its type, tags and name (as the description) into a new `meal_log` row + `meal_tag` rows, in one transaction. Changing or removing a favourite never changes past meals.
- The name is the meal's description (required; `CHECK (length(trim(name)) > 0)`). Saving a favourite whose name (any case) and meal type already exist updates that one: new tags, moved to the top. The same name with a different type is a separate favourite ("Toast · Breakfast" and "Toast · Snack").
- Remove = soft delete (`deleted_at`). The list shows live favourites, `ORDER BY last_used_at DESC, created_at DESC`, at most 3.
- **Recent meals** (no table: read from `meal_log` + `meal_tag`, `SQL.listRecentMeals`): the newest live meal of each different meal with a description. Same meal = same description (trimmed, any case), same type and same tags (sorted). Meals already a favourite (same name and type) are left out. At most 3, newest first. Logging one again copies it into a new meal, like a favourite.

## Heartburn / reflux (Stage 6)

- `reflux_log`: one row per entry; follows the log-table rule. `severity` 0–5 (CHECK): 1–5 is an episode (Mild, Annoying, Uncomfortable, Bad, Severe); **0 = "No heartburn"**, which logs the day as checked (so symptom-free days count in insights) but is never counted as an episode.
- `reflux_tag`: one row per tag (`reflux_id`, `tag`, primary key on both), like `meal_tag`. Three groups share it: what you felt, when it started, what helped (`REFLUX_TAGS`, `lib/reflux.ts`). No CHECK on `tag`; unknown tags are skipped when read. "No heartburn" never has tags (`insertReflux` / `updateReflux` skip them).
- Red flags (never a diagnosis): `trouble_swallowing` or `vomiting` shows a GP card, `chest_pain` shows when to call 112 or 999.
- Food triggers are **not** stored here: they're meal tags (FR-02), and insights link them to heartburn in the 3 hours after a meal (below).
- Saving, editing (tags replaced), Undo and Delete work like meals: one transaction, soft delete only, time never changes on edit.

## Water (Stage 7)

- `water_log`: **one row per glass** tapped on the Water circle (250 ml), not a running total; follows the log-table rule. `amount_ml` is stored (CHECK 1–2000) so a custom glass size later needs no migration.
- The day's total is `SUM(amount_ml)` of live rows on the local day (`waterTotalForDay`), 0 if none.
- No Undo toast: in the sheet under the circle, "Remove a glass" soft-deletes today's newest live glass and "Remove all water today" (after a confirm; also a long press on the circle) every live glass of today, any time, each in one transaction. Glasses aren't listed in Today's timeline; the total is shown under the Water circle.
- Insights (later): a day counts as "water logged" only if it has at least one live glass; a day with none is unlogged, not "0 ml drunk".

## Daily mood check-in (Stage 7b)

- `check_in_log`: a log table (columns above) plus `mood` 1–5 (Awful to Great, required), `stress` 1–5 (Chilled to Very stressed), `sleep_hours` 0–24 in half hours, and `movement` (`none`, `walk`, `workout`).
- **NULL = not answered.** Leave it out of every count and average. `sleep_hours = 0` and `movement = 'none'` are real answers, not the same as NULL.
- **One live check-in per local day.** Checking in again changes that row (`saveCheckIn` in `db/db.ts`), and the unique index `idx_check_in_log_one_per_day` refuses a second one. Undone rows don't count, so a new check-in is allowed after an Undo.
- A change keeps `logged_at` and `utc_offset_min`: the check-in stays on the day it was first saved, even if it's changed after midnight.
- "Sleep last night" belongs to the night before the check-in's local day.

## Streak and XP (Stage 8)

- **Never stored.** Both are worked out from the live logs each time (`getProgress` in `db/db.ts`, `lib/streak.ts`, `lib/xp.ts`), so Undo and Delete correct them.
- **Streak:** local days in a row with at least one live log of any kind (water, "No heartburn" and "Tried, nothing passed" included). It counts back from today, or from yesterday while today has no log.
- **XP:** 10 for each stool, meal, heartburn log and check-in, plus 10 for each local day with water (not per glass).

## Insight counting rules

1. **Deleted rows never count.** The pure insight functions check `deletedAt` themselves, so a caller that forgets to filter can't change a stat.
2. **Unlogged is not "no".** Something counts as "didn't happen" only on days the user logged that kind of thing. Otherwise it's unknown and left out.
3. **Always compare.** A tag's rate is shown beside the rate *without* the tag, with both sample sizes (`n`). A side with `n = 0` has rate `null` (no data), never 0%.
4. **Minimum 5 per side** (`MIN_SAMPLE`) before a comparison may be shown.
5. **Count each stool once**, however many meals it's linked to.
6. **"Tried, nothing passed" (`passed = 0`) is not a bowel movement:** left out of frequency, Bristol averages and food patterns. It still counts as a log (streak, XP, daily goal) and as a constipation sign.
7. **Facts, not advice.** Numbers come only from the user's own logs. No diagnosis, no "you should".

### Heartburn after meals (`heartburnTriggerStats`, `lib/insights/triggers.ts`)

- Window: **3 hours** after the meal, `(meal, meal + 3h]` (matches "lying down within 3h of eating").
- *Reflux-logged day* = a local day with at least one live heartburn entry, **including "No heartburn" (severity 0)**.
- A meal is a **hit** if an episode (severity 1–5) falls in its window.
- A meal is a **no-hit** only if every local day its window touches is reflux-logged (a 22:00 meal's window runs into tomorrow). Otherwise it's left out.
- Insights leaves out a meal until its 3 hours are over (`now`), because the heartburn could still come.
- Sketch (tables `meal_log` and `reflux_log`):

```sql
-- logged days
SELECT DISTINCT date(logged_at, COALESCE(utc_offset_min, 0) || ' minutes') AS day
FROM reflux_log WHERE deleted_at IS NULL;      -- severity 0 included
-- episodes
SELECT logged_at FROM reflux_log WHERE deleted_at IS NULL AND severity >= 1 ORDER BY logged_at;
-- meals, each with its tags as one text ('dairy,spicy')
SELECT m.id, m.logged_at, m.utc_offset_min,
       (SELECT group_concat(tag) FROM meal_tag WHERE meal_id = m.id) AS tags
FROM meal_log m WHERE m.deleted_at IS NULL;
```

The joining and counting is done in `heartburnTriggerStats`, not in SQL, so the rules above stay in one tested place.

### Loose stools after meals (`looseStoolTriggerStats`)

- Stools: live, `passed = 1`, each id once.
- Linked meals: those in `[stool − to, stool − from]`, set by the transit window below.
- A stool with **no meals logged** in its window is left out ("no tag" would really mean "didn't log").
- A stool's tags = all its linked meals' tags, as a set. Hit = Bristol 6–7.

### Transit window (decision, 2026-12-26: option 4)

A user setting, defaulted from the onboarding gut baseline and changeable in Settings. Once it can be changed, the Insights card should say which window it used ("meals 12–72h before").

| Setting | Window | Default when |
|---|---|---|
| Fast | 6–36h | Never by default; the user picks it |
| **Average** | 6–48h | Every baseline except constipated, and when the question was skipped |
| Slow | 12–72h | Gut baseline is "constipated" |

`TRANSIT_WINDOWS` in `lib/insights/triggers.ts`. The setting itself is built with onboarding and Settings.

### The stool chart (`chartDays`, `lib/insights/stoolChart.ts`)

- Each local day gets one average **per kind** of stool it had: hard (1–2), healthy (3–4), loose or soft (5–7). Never one average for the day: a 1 and a 7 must not add up to a "healthy" 4.
- "Nothing passed" is a very short bar in the Constipated colour, as a constipation sign. It's never in an average.
- **Healthy day:** every stool was type 3 or 4, and nothing was "tried, nothing passed".
- The count is "5 healthy days out of 6": days with a stool log, not the days in the week (rule 2).

### Heartburn days and average sleep (`lib/insights/averages.ts`)

- For the week or month on the chart. Heartburn: local days with severity 1–5; two episodes on one day are one day. Only "No heartburn" logged is 0.
- Sleep: the average of the answers. `sleep_hours` NULL is left out; 0 is an answer.
- Nothing logged is "Not logged", never 0 (rule 2).

### Gus's pattern (`bestPattern`, `lib/insights/pattern.ts`)

- The last 90 days, with the comparisons above: heartburn within 3 hours of a meal, and type 6–7 stools 6 to 48 hours after one.
- Shown: the food with the widest gap between its rate and the rate without it, if the gap is at least 20 in 100 and both sides have at least 5. Only foods that come with **more**. "Large meal" and "Lay down" count for heartburn, never for loose stools.
- Stools on the first two days are left out, because the meals before them weren't read.
- It looks at many foods and shows the widest gap, so some patterns are chance. The card gives both counts and no cause. (Tony took out the line saying it could be chance, 2027-01-02.)

## `user_profile` (Stage 2b, migration v7)

- **One row only** (`id = 1`, CHECK), created the first time something is saved. Not a log table: no `logged_at` or `deleted_at` (nothing to undo; the phone is the user).
- `intro_seen_at`: when the first-launch intro (FR-26) was first seen or skipped; NULL = not yet, so the next launch plays it. Saving it again keeps the first time (`COALESCE`).
- `water_goal_ml` (v8, #53): the user's daily water goal; NULL = the default 2 L. CHECK 1000–4000 in steps of 250, the same choices as the picker.
- `water_goal_celebrated_on` (v8, #53): the local day (`YYYY-MM-DD`, `localDay()`) the "goal reached" popup last showed, so it shows once a day, also after a restart. Saving a different goal clears it (the new goal can celebrate). It's saved before the popup shows; if that fails, the popup doesn't show (better to miss one than repeat it).
- Onboarding answers will be added as columns here (CLAUDE.md), each in its own migration.

## `profile_history` (designed now, built with onboarding)

Some profile answers change over time and affect how old logs read: someone who went vegetarian in March, started a medicine, or stopped smoking. Overwriting `user_profile` would lose when that happened.

```sql
CREATE TABLE profile_history (
  id             TEXT PRIMARY KEY NOT NULL,
  field          TEXT NOT NULL CHECK (field IN ('diet', 'medicines', 'conditions', 'smoking', 'alcohol')),
  value          TEXT NOT NULL,     -- JSON: '["vegetarian"]', '"daily"'
  effective_from TEXT NOT NULL,     -- UTC instant the answer took effect
  utc_offset_min INTEGER CHECK (utc_offset_min BETWEEN -720 AND 840),
  created_at     TEXT NOT NULL,
  deleted_at     TEXT
);
CREATE INDEX idx_profile_history_live ON profile_history (field, effective_from) WHERE deleted_at IS NULL;
```

- Every edit **adds** a row; nothing is overwritten.
- Current answer = the latest live row for that field.
- "What was true on day D" = the latest live row with `effective_from` on or before D.
- It has no `logged_at`, so the log-table rule doesn't apply; it keeps its own offset for the same local-day reason.
- Other answers (age, goal, reminders, sounds) stay in `user_profile`.
- Open question for the Medicines stage: the Medicines tab will have its own list with start and stop dates, which may replace the `medicines` field here.

## Server data (planned, ADR 0004)

Designed in the accounts and toilet map stages, after the data protection impact assessment. The rules so far:

- It lives in Supabase, never in the phone's log database, and no log data is ever sent to it.
- The public profile is `community_profile` (nickname and a picture from a set). It isn't `user_profile`, which holds private answers on the phone, and nothing links the two.
- Row-level security on every table.
- **Deleting really erases.** The soft-delete rule above is for logs on the phone. A deleted account's toilet edits stay, with no link to the person.
- Toilets: an unknown field is NULL and reads "Not known", never guessed. The user's location is never stored.

## Languages

The database stores codes (`breakfast`, `fried_fatty`), never translated words, so changing language changes no data. Descriptions and favourite names are the user's own text and stay as typed.
