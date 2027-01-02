# Architecture

Loobly is a **local-first** Android app. Logging works fully offline, and logs never leave the phone. The one exception is opt-in AI insights, which send summary numbers, never raw logs. An optional community (discussion area and toilet map) is planned, kept apart from the logs: [ADR 0004](adr/0004-optional-accounts.md).

## Overview

```
┌──────────────────────── Phone ────────────────────────┐
│  Expo Router screens (app/)                           │
│        │                                              │
│  components/  ←→  lib/ (pure logic: streak, xp,       │
│                         insights, meds, entitlement)  │
│        │                                              │
│  db/db.ts  →  SQLite + SQLCipher (encrypted)          │
│                 key in expo-secure-store (Keystore)   │
│  expo-notifications (local reminders)                 │
└───────────────┬───────────────────────────────────────┘
                │ optional, opt-in only
   ┌────────────┴─────────────┐
   │ Google Play Billing /    │   Supabase Edge Function (AI proxy)
   │ RevenueCat (later)       │   → checks Pro → Claude API (stats only)
   └──────────────────────────┘

Planned, and never connected to db/ or the logs:

  community/  →  Supabase, Ireland region: accounts, posts, toilet data
  toilet map  →  map supplier (sees the phone's IP address and the area shown)
```

## Layers

| Folder | Responsibility | Rule |
|---|---|---|
| `app/` | Screens and navigation (tabs + modals) | No SQL, minimal logic |
| `components/` | Reusable UI (PillButton, Chip, Card, Mascot) | Presentational only |
| `lib/` | Pure functions | No React, no DB — fully unit-tested |
| `db/` | Schema and all queries | The only place that touches SQLite |
| `community/` (planned) | Accounts, discussion area, toilet map | The only place that touches Supabase; never imports `db/`, `lib/insights/` or log types (a test will enforce it) |

## Data

- Schema: `db/schema.sql` is the readable, current shape; `db/migrations.ts` builds it (numbered, append-only, tracked with `PRAGMA user_version`). A Jest test runs both in Node's SQLite and checks they match.
- All SQL lives in `db/` (`db/queries.ts` holds the statements, `db/db.ts` runs them). Screens get the database from `useSQLiteContext()`.
- The native splash stays up until fonts load and `initDatabase()` (key, settings, migrations) finishes.
- Encryption: a 256-bit key is made on first launch and kept in expo-secure-store. SQLCipher needs a development build (not Expo Go or web); until then development runs unencrypted with fake data only, and a release build refuses to start without encryption.
- IDs are UUIDs, timestamps ISO 8601 UTC. Every log row also stores `utc_offset_min` (the phone's offset at `logged_at`), and days are always the user's local day: `localDay()` in `lib/localDay.ts`, `LOCAL_DAY_SQL` in `db/queries.ts`. Column and insight counting rules: [`data-model.md`](data-model.md).
- Insights are pure functions in `lib/insights/` that take plain facts (`MealFact`, `RefluxFact`, `StoolFact`); `db/` turns rows into facts.
- Undo = soft delete (`deleted_at`); every count, list and insight filters deleted rows. The one exception is `getStool(id)`, used only by Undo's pre-fill: it also returns an undone entry (marked `deleted`), and the form copies it only if it really is undone. The Saved screen uses `getLiveStool(id)`, which filters like every other read.
- Today (`app/(tabs)/index.tsx`) lists the live entries on the phone's local day (`listStoolsForDay`, range from `dayRange()` in `lib/today.ts`) and reloads on focus. Edit reuses Log stool with `?editId=`: `updateStool` changes a live entry's choices and never its time. The component gallery moved to `app/gallery.tsx` (development only; a release build redirects home).
- Meals (Stage 5): `app/log-meal.tsx` follows the same pattern as Log stool (`?undoneId=`, `?editId=`, `leaveDecision`). `insertMeal` and `updateMeal` use one transaction for the meal and its tags. Saved takes `kind=meal`. Today merges stools and meals with `listDayEntries` (two indexed reads, one merge pass).
- Favourites (Stage 5b): `insertMeal(db, meal, { saveAsFavourite })` saves the meal and the favourite in one transaction; `logFavourite` copies a favourite into a new meal in one transaction and returns null if it was removed. Log meal shows favourites and recent meals (`listRecentMeals`, no table: a window query over `meal_log`) at the top, new logs only, each with LOG IT (`components/MealPickRow.tsx`); `logMealAgain` copies a recent meal like `logFavourite`.
- Route parameters are read with `oneParam()` (`lib/params.ts`): a missing, empty or repeated parameter becomes `null`, and the screen handles that on purpose.

## Key decisions

See [`adr/`](adr/).
