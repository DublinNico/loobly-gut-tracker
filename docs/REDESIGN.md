# Loobly redesign v2: "Big Gus"

Replaces the "Gold" look. The problem with Gold: pale boxes everywhere and a tiny Gus.
This version: one strong colour per screen, big pictures, few boxes, and Gus as the star.

Each screen has a light and a dark image in `assets/redesign-v2/` (`today.png`, `today-dark.png`, and so on), drawn at 412x892.
The images show the look. This file decides where they disagree, and the code decides what the app does.

## What must not change

- Data, database, queries, navigation, undo, edit, drafts, validation, error messages, safety wording.
- Anything a screen has now that its image doesn't show. Keep it and restyle it: time field, favourites and recent meals, description, GP cards, badges, load errors, Discard dialogs, water goal picker, goal celebration, light/dark switch, cigarette/vape/drink placeholders, "Back to today", the Week/Month switch.
- The real Gus, his moods and animations. Numbers and entries in the images are samples. Never show a made-up number in the app.
- Nunito, 44px touch targets, 4.5:1 text contrast, font scaling, Reduce Motion, TalkBack labels, the 360x780 layout.

## Colours

All in `theme.ts`, same names in both modes.

| Token | Light | Dark |
|---|---|---|
| page | #FFFFFF | #0C1A14 |
| text | #12372A | #FFFFFF |
| muted text | #4A6359 | #B5C7BE |
| main button / its text | #12372A / #FFFFFF | #FFD23F / #12372A |
| selected outline | #12372A | #FFD23F |
| selected chip fill | #E3F4B8 | #2F4A16 |
| chip outline | #C9D6D0 | #48635A |
| quiet fill (text field, unpicked stress level, day with no stool) | #EEF3F0 | #1C3128 |
| empty ring or day | #E4EBE7 | #2B4036 |
| soft green (healthy band, History panel, round - and + buttons) | #E3F4B8 | #274A23 |
| tab bar | #FFFFFF | #14261E |
| tab, not open | #5A7268 | #B5C7BE |
| tab, open | #12372A | #FFD23F |

**Top colour of each screen.** Text on it is #12372A in light and white in dark.

| Screen | Light | Dark |
|---|---|---|
| Today | yellow #FFD23F | night blue #244A8F, with moon and a few still stars |
| Log stool | lime #C3E66B | #1F5A33 |
| Saved | sky #6CC4FA | #1D4E7A |
| Log meal, and the pattern panel on Insights | coral #FF9C80 | #8A3A2A |
| Heartburn | yellow #FFD23F | #244A8F |
| Check-in | light sky #8FD3FF | #1D4E7A |
| Medicines | mint #7FDCC4 | #14604F |
| History, Insights | page colour | page colour |

**Meanings**, same in both modes, always with #12372A on them and never as the only sign:
healthy #7FC241 (calendar days #A9DB62), hard #FF8B6B (calendar days #FF9C80), loose or soft #6CC4FA (calendar days #8FD3FF).
**Log kinds:** meals #FFB59E, water #8FD3FF, heartburn and streak #FFD23F, mood #C3E66B.
**Stool drawings:** #8A5A3C in light, #B07B50 in dark.
**Brick** stays for warnings only. It must still stand out on the coral, yellow and dark tops; check its contrast there.

## Shape and type

- Few cards. Use colour areas, space and bold headings to group things. No outlines round content, no shadows, gradients or glows.
- Coloured top: straight to the screen edges and behind the status bar. On log screens and Medicines its bottom corners have radius 44. On Today and Saved it ends in a wide curve (a hill) that Gus stands behind.
- Main button: full-width pill, 64 high, label 20/900. One per screen.
- Second action: an underlined 17/900 text link under the main button, with at least a 44px touch area.
- Chips: 44 high, radius 14, 2px outline. Picked = selected fill and selected outline.
- Picture choices (stool type, meal, flame, face): radius 14-16 tiles on the coloured top, white at 45% in light and 16% in dark. Picked = page colour with a 3px selected outline.
- Type sizes: 50 Saved headline, 43 Insights and History title, 38 picked choice and the Medicines heading, 31 Today sentence, 27 question, 20 section heading and button, 17 links, 15-16 body, 14 small, 12 tabs. Weight 900 for headings and numbers, 800 for labels, 700 for body.

## Screens

**Today**
1. Streak and XP as pills at the top, with the light/dark switch between or beside them. They stay on one line, as now.
2. One full sentence from Gus as the heading. It names what is left of the four goals: stool, meals, water, mood. Write it as a pure, tested function. Keep a safe sentence for when something failed to load, nothing is logged, or every goal is done.
3. Gus waving, about 270 wide, behind the hill. Smaller on short phones so Log stool still shows without scrolling.
4. "Log stool".
5. Four round buttons: Meals, Water, Heartburn, Mood. 80px circle, coloured middle, 4px progress ring (thinner after the phone test), name and value under it. Heartburn has no goal, so its ring stays empty. Tapping does what the tile does now. Water keeps + (tap), remove one, remove all and the goal picker; tell me in the briefing how each will be reached, and keep every one usable with TalkBack.
6. Cigarette, Vape, Drink, as now.
7. Today's log as plain rows: picture, name, time. Edit and Delete must stay reachable.

This replaces the Daily goals card and the four tiles.

**Log stool:** the picked type large, its name, one sentence about its range, then all seven types in one row with their numbers. Before anything is picked, show a friendly prompt instead of a picture, with nothing selected. Each of the seven needs a full TalkBack label (number, name, range). Then the time field, the "Anything else?" chips, "Save", and a link for nothing passed. On narrow phones each choice must still be at least 44 wide, so let the row scroll sideways if it has to.

**Saved:** Gus cheering at about 340 wide over the hill, headline, sentence, "N days in a row" with seven day circles for this week (filled only for days with a log), XP pill, any new badge, "Continue", Undo link. A red-flag entry keeps today's behaviour: GP card, no cheering, no confetti.

**Log meal:** plate drawing and Gus, four meal tiles with pictures, then everything the form has now.

**Heartburn:** large flame that grows with severity, the severity word, five flame tiles, then the form. Ticking "Chest pain" (and only then) shows the 112/999 card under the chips and scrolls to it. "No heartburn" becomes the link. Keep its current wording if tests or docs rely on it.

**Check-in:** Gus with a face that matches the picked mood (reuse his moods, and add only the faces that are missing), the mood word, five face tiles, then stress, sleep and movement. Levels up to the picked stress number are filled yellow.

**History:** month name as the title. Each day is a circle coloured by that day's stools: healthy, hard, loose, or quiet if none. If a day has more than one kind, tell me in the briefing what you suggest. Say the result in the TalkBack label too, and keep a small mark for days that only have other logs. Keep the Week view. Below, a soft green panel with the picked day's entries and "Add to this day".

**Insights:** a full-width Week/Month switch, the healthy days, a bar chart (taller = looser) with its colour key, heartburn days and average sleep, Gus's pattern on a coral area from edge to edge with a thinking Gus, then the badges (Stage 11b). Tony asked for bars and the switch in place of the image's dots and "See month". "See those meals" opens the meals with that tag (`app/pattern-meals.tsx`): the coral top of Log meal, then a card per meal (Tony asked for cards here). Never show sample numbers.

**Medicines:** not built yet. Keep the placeholder, in the new colours. The image is the target for that stage.

**Settings, sheets, pop-ups, dev gallery:** same colours, buttons and chips, no coloured top needed.

**Launch screen and intro:** yellow #FFD23F in both modes with #12372A words, so the app opens straight into Today's colour. Gus has no outline.

**App icon and website:** leave as they are.

## Order of work

1. `docs/REDESIGN.md` replaced by this file; `CLAUDE.md` and `.coderabbit.yaml` updated to match.
2. `theme.ts` and the contrast tests.
3. Shared parts: button, link, chip, picture tile, coloured top, hill, progress circle, tab bar.
4. Today. 5. Log stool and Saved. 6. Meal, heartburn, check-in. 7. History. 8. Insights, Medicines, settings, sheets, launch and intro.
9. Remove parts nothing uses any more. Search for leftover hard-coded colours. Run lint, type-check and all tests. Check both modes at 412x892 and 360x780, and with large text.

## Decisions made while building it (2027-01-01)

- **Water on Today:** tap the circle = one glass. Tap the amount under it = a small sheet: "Remove a glass", "Remove all water today" (asks first), "Change your goal". A long press on the circle also removes all. TalkBack has each one as an action on the circle too.
- **A History day with more than one kind of stool:** the circle has one upright stripe per kind, in the order hard, healthy, loose. Never an average. Hard days also have a small line under the number and loose days a small wave, so colour is never the only sign. "Nothing passed" on its own stays quiet, with the small dot for other logs.
- **One new query** (`dayStools`, read-only): the calendar needs each day's stool types. No other query changed.
- **Log rows:** the whole row is a button that opens its Edit and Delete links. Symptoms, tags and the warning triangle show without opening it. Newest first, as before.
- **Brick never goes on a coloured top** (only 2.8 to 4.0 to 1 there). Errors, GP cards and the 112/999 line sit on the page colour. Text on a coloured top is always the full text colour, never muted.
- **Small stool drawings on the dark tiles** use a lighter brown (`stoolOnTile`): the normal one is only 1.5 to 1 there.
- **The bottom menu** is a flat bar on the bottom edge, no longer floating.
- **Very large font:** the biggest sizes step down the type scale, so a long word like "Uncomfortable" never breaks in the middle. Text never ends up smaller than at the normal setting.
- **Link words** stay "Nothing passed" and "No heartburn".

**Changed after the phone test (2027-01-01):** water counts glasses ("5 of 8"), not litres; the circles' rings are 4px; the words under the circles step down a size, then the circles go two a line, so "Heartburn" never breaks; a month name never breaks; calendar days are 40px at most, so two never touch; the chest-pain line shows only after ticking a new "Chest pain" option on the heartburn screen.
