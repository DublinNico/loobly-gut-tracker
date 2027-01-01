# Loobly redesign: "Gold"

Restyle the whole app to this spec, in light and dark. It replaces the "Bean pantry" look.
The mockup images show Today, Log stool, Saved and Insights. Every other screen follows the same rules.

## What must not change

- Features, data, database, navigation, button actions, undo, reminders, safety cards and their wording.
- Anything a screen has that the mockup doesn't show: keep it and restyle it. The mockups are not a list of what to delete.
- The real numbers and the real Gus. Both are placeholders in the mockups.
- Nunito only, touch targets of at least 44px, text contrast of at least 4.5:1, pinned action buttons, Motion and Reduce Motion rules.

## Colours

Same token names in both modes. No hard-coded colours in screens or components.

| Token | Light | Dark |
|---|---|---|
| page | #FAF9F5 | #0C0B06 |
| card | #FFFFFF | #1D1B14 |
| card outline (1px) | #ECE9DD | none |
| text | #0C0B06 | #FFFFFF |
| muted text | #5F5C4F | #B8B4A5 |
| track (empty part of a chart) | #E9E6DA | #322F24 |
| main button | #AE9B56 | #AE9B56 |
| text on main button | #0C0B06 | #0C0B06 |
| second button | #EAE6D8 | #322F24 |
| small round + button | #F4F1E7 | #322F24 |
| selected tint | #E0F1EE | #1F3F3A |
| selected outline (2px) | #4C8F84 | #9FD1C9 |
| gold icon | #7A6828 | #AE9B56 |
| blue icon | #3F638C | #7E9DC1 |
| stool picture box | #F4F1E7 (white when selected) | #FAF9F5 |

Same in both modes. Text on the three main colours is #0C0B06.

| Meaning | Colour | Label background | Label text |
|---|---|---|---|
| Healthy, mood | mint #9FD1C9 | #E0F1EE | #23574E |
| Constipated, food, streak | gold #AE9B56 | #F1EBD3 | #5E4F18 |
| Loose, soft, water, sleep | blue #7E9DC1 | #E3EBF4 | #2F4E73 |

- On a selected row, the healthy label's background is white so it still shows.
- Brick stays for warnings only (blood, GP card, over a limit). Propose dark versions for approval.
- XP and the Medicines tab lose berry: XP is a plain card pill, and Medicines uses the same tab style as the rest.

## Type (Nunito)

- Screen title 38 / 900. Log screen question 27 / 900. Saved headline 36 / 900.
- Big number 28-50 / 900, with its unit beside it at 14-20 / 700 in muted text.
- Card heading 15-18 / 800. Body 14-15 / 700. Labels 12 / 800. Nothing below 12.

## Shape and spacing

- Screen side padding 20. Gap between cards 12-14.
- Radius: large cards 28-30, list rows 22, chips 14, stool picture box 12. Keep `innerRadius()` for nested corners.
- Main and second buttons: flat pills, 60 high, fully rounded, 17-18 / 800, sentence case ("Save", not "SAVE").
- Remove the 5px bottom edge and the 3px press shift. Pressed = slightly darker, within 100ms.
- No shadows, gradients or glows.

## Shared components

- **Main button:** one per screen, and the only solid one.
- **Chip:** 44 high, card background, radius 14. Selected = tint plus 2px outline, never a solid fill.
- **Selectable row:** 70 high, radius 22, same selected style as a chip.
- **Tab bar:** floating card pill, 16 from the sides and 18 from the bottom, radius 36, padding 10. Active tab = selected tint, radius 26. Scrolling content must not end up hidden behind it.
- **Week/Month switch:** card pill, active side = selected tint.
- **Gus message:** Gus on the left, a card bubble on the right. Full, friendly sentences.

## Screens

**Today**, top to bottom:
1. Title, with streak and XP as small card pills on the right, then a light/dark switch (sun or moon on the knob).
2. Gus and his message.
3. "Log stool" main button. It scrolls with the page.
4. Daily goals card: "3 of 4" on the left with a key under it (water without its amount: the Water tile shows that), ring chart on the right (stool brown, meals gold, water blue, mood mint, not done = track).
5. Two-by-two tiles: Meals, Water, Heartburn, Mood. Each has an icon in its own colour (meals gold, water blue, heartburn orange #C2570C or #E8935A in dark, mood mint; stool is brown #8B5A3C or #B87850 in dark), name, round + button, big value and unit. Same actions as the current buttons.
6. Cigarette, vape and drink quick-log buttons, where the user has them on: one compact row of second-style pills showing today's count.
7. Today's timeline, as rows.

**Log stool:** question and round close button, seven rows (picture, name, zone label), "Anything else?" chips in three columns, then pinned "Nothing passed" (second) and "Save" (main) side by side.

**Saved:** Gus cheering on a blue circle with gold and mint confetti, headline, one sentence about what was logged, streak and XP cards, "Continue", then the Undo line.

**Insights:** title with Week/Month, "Healthy days 5 of 7" with a colour key, bar chart coloured by zone with the Bristol type on each bar (T4), two small stat cards (heartburn days, average sleep), mood faces for the week, and a tinted "Gus spotted a pattern" card. Keep every other card already there.

**Log meal, heartburn, check-in, drink:** same layout as Log stool: question, rows or chips, pinned buttons. The 112/999 line stays visible on heartburn.

**Medicines, reminders, settings, onboarding:** cards and rows as above, one main button per screen.

**Settings** (nothing opens it yet; the switch on Today picks light or dark): add Appearance with Light, Dark and Match my phone (default). Save the choice and apply it straight away.

The splash screen and the intro are blue #7E9DC1 with near-black words. Leave the app icon and website as they are for now.

## Order of work

1. Update `CLAUDE.md` (and `.coderabbit.yaml` if it repeats the rules) so they match this file. Remove: olive as the primary colour, 5px bottom borders, radius 14-18, the fixed #FAFAF7 page background, berry for Medicines, capitals on buttons.
2. `theme.ts` with both colour sets, and the way screens read the current mode.
3. Shared components.
4. Today, Log stool, Saved, Insights.
5. All remaining screens that exist. Don't build screens that aren't built yet.
6. Appearance setting.
7. Checks: search for leftover hard-coded colours, run the tests, check contrast in both modes, and check layouts at 412x892 and 360x780.
