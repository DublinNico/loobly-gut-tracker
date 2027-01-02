# Irish translations: what is approved

Loobly is in Irish and English. Irish written by Claude is a **draft** until a fluent speaker approves it. **No release goes out with drafts.**

## Rules

- **Draft:** written, not checked. **Approved:** a fluent speaker read it in the app, or beside its English text.
- **Safety wording needs two checks**, on different days or by different people: the GP cards, chest pain and 112/999, dose wording, "not medical advice" and the crisis guide. Both languages must say the same thing.
- If the English or the Irish changes, it goes back to draft.
- Record the reviewer as initials or a role, never contact details: this repo is public.

## Safety wording

| Text | Status | First check (who, when) | Second check (who, when) |
|---|---|---|---|
| `safety.blood.title`: GP card on Log stool, Saved and the timeline | Draft | | |
| `safety.blood.message`: Same card: blood or a black colour | Draft | | |
| `safety.refluxGp.title`: GP card on Log heartburn, Saved and the timeline | Draft | | |
| `safety.refluxGp.message`: Same card: trouble swallowing or vomiting | Draft | | |
| `safety.chestPain.title`: Chest pain card: when to call 112 or 999 | Draft | | |
| `safety.chestPain.message`: Same card: the 112/999 sentence | Draft | | |
| `safety.waterGoal`: Water goal: follow a doctor's advice | Draft | | |
| `safety.medicines`: Medicines: follow your doctor or pharmacist | Draft | | |

A test fails if a safety text is missing from this table, or if 112 or 999 is missing from the chest pain card.

## Everything else, by screen

The texts are in `lib/i18n/ga.ts`, beside their English in `lib/i18n/en.ts`.

| Screen or group | Status | Checked by, when |
|---|---|---|
| `common`: buttons, and questions used on many screens | Draft | |
| `tabs`: the bottom menu | Draft | |
| `kinds`: the five kinds of log | Draft | |
| `bristol`: the seven stool types | Draft | |
| `zones`: constipated, healthy, soft, diarrhoea | Draft | |
| `range`: Gus's sentence about a stool type | Draft | |
| `symptoms`: the chips on Log stool | Draft | |
| `mealTypes`: breakfast, lunch, dinner, snack | Draft | |
| `mealTags`: what was in a meal | Draft | |
| `refluxTags`: the chips on Log heartburn | Draft | |
| `severity`: heartburn 1 to 5 | Draft | |
| `moods`: the five moods | Draft | |
| `stress`: stress 1 to 5 | Draft | |
| `movement`: walk, workout | Draft | |
| `weekdays`: day names | Draft | |
| `weekdayLetters`: one letter per day | Draft | |
| `months`: month names | Draft | |
| `monthsShort`: short month names | Draft | |
| `dates`: today, yesterday, full dates | Draft | |
| `streak`: days in a row | Draft | |
| `today`: Today | Draft | |
| `sentence`: what Gus says on Today | Draft | |
| `circles`: under the round buttons | Draft | |
| `water`: water and the water goal | Draft | |
| `entry`: entries on Today and History, edit and delete | Draft | |
| `loadFailedToday`: errors on Today | Draft | |
| `loadFailedDay`: errors on History | Draft | |
| `time`: When was it? | Draft | |
| `logStool`: Log stool | Draft | |
| `logMeal`: Log meal and favourites | Draft | |
| `logReflux`: Log heartburn | Draft | |
| `checkIn`: Check-in | Draft | |
| `saved`: Saved | Draft | |
| `history`: History | Draft | |
| `results`: constipated, healthy, loose | Draft | |
| `spokenStools`: a day's stools, for TalkBack | Draft | |
| `insights`: Insights | Draft | |
| `pattern`: what Gus noticed on Insights | Draft | |
| `spokenChart`: the chart, for TalkBack | Draft | |
| `badges`: badges | Draft | |
| `intro`: the intro | Draft | |
| `settings`: Settings | Draft | |
| `errorScreen`: the app couldn't open | Draft | |
| `notFound`: a screen that doesn't exist | Draft | |

## Questions for the reviewer

- **Stool, poo:** `stól` is used in forms, and `cac` only where the English says "poo". Is `cac` friendly enough, or too strong?
- **GP:** `dochtúir teaghlaigh`. **Heartburn:** `daigh chroí`. **Constipated:** `iata`. **Insights:** `Léargais`.
- **Meh:** `Leamh`. **Annoying heartburn:** `Cráiteach`. Do they match the strength of the English?
- **Streak:** `lá as a chéile`. Would a shorter or livelier word suit?
- **Plurals:** numbers are followed by `lá`, `gloine` and `uair` in the right form for 1, 2, 3–6, 7–10 and the rest. Please check each form in `streak`, `water`, `circles` and `checkIn`, including 11 and over (11, 12, 20), where the noun can change again.
- **Chips and labels** stand alone, so adjectives don't change for the noun beside them ("Cineál 4 · Sláintiúil").
- **None of these** (on Log meal): `Níl aon cheann díobh seo ann`. It must clearly mean "none", never "any one of these".
- **Arm** in the chest pain card: `lámh` can mean hand or arm. Is it clear enough?
- **Dialect:** this is meant to be standard Irish. Some words lean to a region (`Conas`, `Cad` and `Cathain` to Munster, `Maith thú` to Connacht). Does the mix sound natural?
