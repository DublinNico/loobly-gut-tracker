# Loobly — project guide for Claude

## What this is

App name: **Loobly** (Play Store title "Loobly: Poo & Gut Tracker"; domain loobly.ie). The old working title "Gut Tracker" is retired: never use it in UI, code or store text.
A local-first mobile app for tracking stool (Bristol scale 1–7), heartburn/acid reflux, food, water and mood to improve gut health. Playful, gamified UI (streaks, XP, daily goals, badges) with an original mascot "Gus", a friendly green kidney bean with a little sprout on top.
For the Irish market: the first release is the Republic of Ireland only, in Irish (as Gaeilge) and English. It also gets an optional discussion area and a public toilet map (later stages). Target launch: 10 August 2027. Decisions: `docs/adr/0004-optional-accounts.md`.

## How to work with me

- I'm learning. Build ONE stage at a time; never jump ahead.
- **Never create, edit or delete files, install packages or run build/generate commands until I say "go" (or "build it").** Reading files and answering questions is fine. If unsure whether I've approved, ask.
- **Never run git commands that change the repo or talk to GitHub unless I say so:** no commit, push, pull, fetch, merge, rebase, reset, checkout/switch of branches, tag, or opening/merging pull requests. Read-only commands (`git status`, `git diff`, `git log`) are fine. When work is ready, suggest the exact git commands and a commit message, and wait for me to say "commit", "push" or "pull".
- Start every stage or story with a **briefing** (below), then stop and wait.
- After code, explain each new concept in 3–5 bullet points.
- Progress lives in `docs/PROGRESS.md`. Read it at the start of every session.
- At the end of every stage, after I've tested it, update `docs/PROGRESS.md`: stage done, decisions made, anything left over, next stage. Show me the changes and wait for my OK.

## Briefing (before every stage or story)

Use these headings, keep it short, and stop at the end with "Reply 'go' to start, or tell me what to change."

1. **Goal:** what this stage delivers, and the issue/requirement ID (e.g. FR-01, #5).
2. **Boilerplate and libraries:** templates, Expo/RN APIs and packages to be used; flag anything new to install and why.
3. **Files:** each file to create or change, with one line on its job.
4. **Code outline:** components, hooks, functions and methods with their signatures (name, parameters and types, return type), plus key variables, state and props.
5. **Data structures:** types/interfaces, arrays, maps/sets, DB tables and columns touched, and why each fits.
6. **Algorithms:** step-by-step logic for anything non-trivial (e.g. streak counting, pattern detection, next-dose date), with time/space complexity in Big O.
7. **Tests:** unit tests and edge cases (boundary values, empty data, midnight, undo), and the manual test on my phone.
8. **Risks and questions:** anything that could break or that you need me to decide.

- Keep components small and typed. No new libraries without asking.
- Tell me exactly how to test the stage on my phone (Expo Go).

## Stage review (after I've tested a stage)

Before updating `docs/PROGRESS.md` or suggesting a commit:

1. Start a fresh sub-agent to review the stage. It must not edit files, but it may read code and run the tests.
2. Give it only: the stage's goal and acceptance criteria, CLAUDE.md, and the uncommitted changes (new files included). Don't give it your reasoning or say the code works.
3. It runs two separate checks: does the code do what the stage asked, and does it follow CLAUDE.md?
4. It also looks for missing tests, needless code and anything that breaks existing screens, and checks the privacy, undo and safety-card rules wherever they apply.
   It reads beyond the diff: the code that uses anything the change renamed, removed or changed the behaviour of (callers, screens, queries, tests), so a break in an untouched file is caught too.
5. It tries to disprove each problem it finds and reports only those that hold up, each with file, line, severity and a concrete example of what goes wrong.
6. Show me the findings and explain each in plain words, so I learn from it. Don't fix anything until I say "go".
7. After fixes, rerun the tests and have the reviewer check only what changed.

## Stack

- Expo (managed) + TypeScript + Expo Router (tabs + modals)
- expo-sqlite — schema in `db/schema.sql`
- @react-native-community/datetimepicker: the phone's own clock, for the time of an entry added to a past day
- @expo-google-fonts/nunito
- Charts later: react-native-gifted-charts (ask first)
- Sound later: expo-audio (ask first; not expo-av) + expo-haptics
- Accounts, discussion area and toilet data later: Supabase in the Ireland region (ask first)
- Toilet map later: MapLibre with an EU map supplier is the proposal; it gets its own ADR before it's built (ask first)
- Tests: Jest (jest-expo) for pure logic

## Folder layout

- `app/` routes (tabs: index = Today, history, medicines, insights; modals: log-stool, log-meal, log-reflux, check-in, saved; onboarding stack shown once before tabs)
- `components/` PillButton, TextLink, Chip, PictureTile, ColourTop (and the hill), ProgressCircle, LogScreenParts (header and footer of every log screen), Mascot
- `db/` schema.sql, db.ts (all queries live here)
- `lib/` pure logic (streak, xp, insights, entitlement) + tests
- `lib/i18n/` the language files (`en.ts`, `ga.ts`) and `makeT()`; screens get `t` from `useLanguage()`, functions in `lib/` take it as their first argument
- `hooks/` React hooks that hold state or talk to the database or the phone (e.g. useTodayWater, useReduceMotion) + tests; the logic they use stays pure in `lib/`
- `community/` (later) everything that talks to Supabase: accounts, discussion area, toilet map. Never imports from `db/`, `lib/insights/` or log types
- `theme.ts` both colour sets, radii, spacing, fonts

## Design tokens: the "Big Gus" look, in light and dark

Full spec: `docs/REDESIGN.md`. One strong colour per screen, big pictures, few boxes, and Gus as the star. Values live once in `theme.ts` (two colour sets with the same names); screens read them through `useTheme()` and `makeStyles()` in `hooks/useTheme.tsx`. Never a hard-coded colour in a screen or component.

- Light: page #FFFFFF, text #12372A, muted #4A6359. Dark: page #0C1A14, text #FFFFFF, muted #B5C7BE
- Each screen has its own top colour, straight to the edges and behind the status bar (Today yellow or night blue, Log stool lime, Saved sky, Log meal coral, Heartburn yellow, Check-in light sky, Medicines mint; History and Insights use the page colour). Text on it is always the full text colour, never muted
- Main button: dark green with white text in light, yellow #FFD23F with #12372A text in dark. Second action: an underlined text link under it. Small actions inside a list: a soft green pill or a link
- Chips: 2px outline; picked = selected fill plus a selected outline. Picture choices: a see-through white tile; picked = page colour with a 3px outline
- Three meanings, the same in both modes, always with #12372A on them: green #7FC241 = healthy, coral #FF8B6B = hard, sky #6CC4FA = loose or soft. The calendar uses a paler shade of each
- Each kind of log has its own colour: meals #FFB59E, water #8FD3FF, heartburn and streak #FFD23F, mood #C3E66B; stool drawings are brown
- Brick is for warnings only (blood, GP card, errors, over a limit), and never on a coloured top: it doesn't stand out enough there
- Colour is never the only sign of something. Put words, a number or a shape beside it
- Gus and the faces keep the same colours in both modes. The splash screen and the intro are yellow #FFD23F in both modes, with #12372A words
- Font: Nunito 700–900 (900 headings and numbers, 800 labels, 700 body). Sizes live once in `theme.ts` (`typeScale`), from 50 (Saved headline) to 12 (tabs); never use other sizes, and nothing below 12.
  - Respect the phone's font size setting: never turn off font scaling, and let text wrap rather than cut off. With a very large font the biggest sizes step down the scale (`largeTextStep` in `lib/layout.ts`), never below their normal size. One exception: the streak and XP pills at the top of Today each stay on one line; they grow with the font size until the line is full (`lib/statsBar.ts`). If the tab names no longer fit, the tabs show icons only.
- Shape: coloured tops have a bottom radius of 44, or end in a hill that Gus stands behind (Today, Saved). Chips and picture tiles 14, text field 20, pop-ups 28. Main buttons are flat full-width pills, 64 high, in sentence case ("Save"). Smaller buttons and links are 44. Pressed = a slightly different shade, no movement. No shadows, gradients or glows, and no outlines round content.
- Screen side padding 24.
- Appearance: matches the phone until the user taps the light/dark switch at the top of Today; the choice is saved on the phone with expo-secure-store. Settings (a link at the bottom of Today) also has Match my phone.
- Touch targets ≥ 44px. Text contrast ≥ 4.5:1 in both modes (`lib/__tests__/contrast.test.ts`).
- Reference phone: Samsung Galaxy A27 (6.7", 1080×2340, ~412×892 dp). On every screen, the content area scrolls and the action buttons (Save, Done, footers, tab bar) stay pinned and visible (Today's "Log stool" is the exception: it scrolls). Test layouts at this size and at a small phone (360×780).

## Design principles

Check these in every briefing; CodeRabbit (`.coderabbit.yaml`) checks them on every PR.

- One solid main button per screen; every other action is an underlined link or a soft pill, so the main action stands out. On Today it is "Log stool", under Gus; it scrolls with the page.
- Chips are choices the user taps; buttons are actions. They must look clearly different.
- Group with spacing: `spacing.sm` inside a group, `spacing.lg` between groups.
- Few boxes: group things with colour areas, space and bold headings, not with a card round each one.
- Most-used actions first; order Today's buttons by the user's main goal.
- Each screen does one job. A log takes under 10 seconds, with Save reachable without scrolling.
- Keep Gus and icons simple shapes, readable at 24px.
- Avoid AI design slop: no sparkle icons (including for AI), no arrows on every button, no pulsing dots, no glows or blurs, no serif or italic display fonts, no made-up stats (numbers come only from the user's own logs), and Gus speaks in friendly full sentences, not two-word fragments. See also "Avoid the AI-built look" below.

### Avoid the AI-built look

- No small label or pill above a heading. A heading must make sense on its own.
- No centred heading over a row of identical icon cards.
- No coloured stripe down the side of a card or box, unless the colour carries meaning (brick for a warning, an outline for a selected state).
- Font is Nunito (700–900) only. Never fall back to Inter.
- Page background comes from the `page` token. No cream backgrounds, even if an old wireframe shows one.

### Motion

Applies from Stage 6; existing screens are updated when we next work on them.

- **Confirm saves:** a quick log's button (the Water circle, + Cigarette, + Vape) draws a tick and pulses once (~300ms) with the haptic, never just a label swap. Full logs (stool, meal, heartburn, check-in) confirm on the Saved screen.
- **Stage the focus:** when a modal, sheet or pop-up opens, dim the screen behind it (the `scrim` token, fade ~200ms). Only the pop-up is interactive.
- **Frequency of use:** the more often an action is used, the less it animates. Water circle, + Cigarette, + Vape, chips and tab changes: 150ms or less, no Gus. Saved screen: short, and never blocks the next tap. Big Gus moments are for streak milestones, badges and the daily goal only.
- **Respond fast:** every tap gives visible feedback within 100ms, and every log shows its result within 400ms. Quick logs update the screen straight away, then write to SQLite; if the write fails, roll back and show an error. Full logs write first (it's fast) and show the result as soon as it's saved. No spinners for local data.
- **Reduce Motion:** replace pulses, bounces and scaling with a simple fade or no animation. Haptics still follow their own toggle.
- **Interruptible:** a tap during any animation responds immediately. Never lock the screen until an animation ends.
- **Gus:** squash and stretch on landing, a small crouch before a jump, and his sprout settles ~100ms after his body. Ease in and out, never linear.

## Rules

- **Logs stay on the phone**, in the encrypted database. They're never sent to a server or linked to an account. Logging in doesn't back them up, and the app says so at sign-up and in Settings.
- No analytics. The only network calls allowed are: Supabase (accounts, discussion area, toilet data), the chosen map supplier, Google Play Billing/RevenueCat, and the opt-in AI proxy (stats only, never raw logs). Logging never needs the internet.
- Server code lives in `community/` and never imports from `db/`, `lib/insights/` or log types. A test enforces it.
- Medicines: the user enters their own medicines and schedules (daily, weekly, every N days, as needed). The app tracks doses (taken / skipped), reminds on the user's schedule, and for injections records and suggests rotating the site. Never suggest, change or comment on doses; always say to follow the doctor or pharmacist. The Medicines tab looks like the other tabs.
- Undo everywhere: quick logs (cigarette, vape, medicine dose) show an "Undo" toast for 5 seconds; water is counted in glasses (250 ml each, goals too) and has a sheet under the Water circle instead (tap the amount): "Remove a glass" (the newest one, any time) and "Remove all water today" (asks first; also a long press on the circle); full logs (stool, meal, heartburn, check-in) open the Saved screen, which has "Logged by mistake? Undo". Undo = soft delete (set deleted_at), never a hard delete, and all counts, streaks, XP and insights ignore deleted rows. Past entries can be edited or deleted from the Today timeline. As-needed medicines have a − button next to "+ Log dose". All of this is for logs on the phone: deleting an account or a post really erases it from the server.
- Reminders: user-controlled per type (medicines, stool, meals, heartburn, check-in, water), each with on/off, frequency and time; quiet hours 10pm–7am apply to everything except medicines. Ask for notification permission only when the user first turns a reminder on.
- Launch: **every launch** shows only the native splash (expo-splash-screen: Gus on yellow #FFD23F), held only while fonts and the DB load, then straight to Today. **First launch only** (no `onboarded` flag): a two-screen intro before onboarding: 1) yellow background, Gus drops in with a squash-and-stretch bounce and waves (~1s); 2) Gus shrinks up and the dark green "Loobly" wordmark (Nunito 900) pops in with "Get to know your gut" (~1s), then onboarding. Tap anywhere skips. Reduce Motion: show screen 2 static for 1s. Gus has no outline. No sound.
- Onboarding: welcome + 9 one-question-per-screen steps (age, about you, habits, gut baseline, symptoms, diet, health, goal, reminders + privacy). Every step except age is skippable; answers saved to `user_profile` and editable in Settings. App is 16+: the age question must be answered, and "Under 16" blocks continuing (GDPR digital age of consent in Ireland). Use answers to personalise: hide irrelevant food tags, order Home buttons and goals by main goal, schedule the reminder, set AI opt-in.
- Bristol 1–2 = constipated, 3–4 = healthy, 5 = soft, 6–7 = diarrhoea.
- Data quality (`docs/data-model.md`): every log table has `id`, `logged_at`, `utc_offset_min`, `created_at`, `updated_at`, `deleted_at`, and days are the user's local day (`localDay()` / `LOCAL_DAY_SQL`, never `date(logged_at)`). Insights: unlogged is not "no" (count only days the user logged that kind of thing); show each tag's rate beside the rate without it, with both sample sizes, minimum 5 per side; count each stool once; ignore deleted rows.
- "Tried, nothing passed": a button on Log stool that saves a stool entry with `passed = 0` and no Bristol type (straining and pain can still be ticked). It counts as a log for streak, XP and the daily goal, and as a constipation sign in Insights, but it is NOT a bowel movement: exclude it from stool frequency, Bristol averages and food-pattern stats. Insights shows "X days since your last logged poo" (passed = 1 only) as information; no GP card for this.
- Sounds: light, short (≤ ~400ms), soft (≤ ~50% volume, no harsh highs), bundled with the app. **Off by default** (setting `sounds_enabled`, offered on the onboarding privacy/reminders step and in Settings); haptics have their own toggle and stay on. Respect silent mode and mix with the user's music (never interrupt it). All playback goes through one `useSound()` hook in `lib/sound.ts` that preloads every sound once; nothing else touches audio. Every sound is paired with a haptic. Map: chip/card tap = soft tok (or haptic only); log saved = two-note bloop; Saved screen = Gus squeak + confetti pop; Water circle = glug; daily goal done = 3-note chime; streak milestone = small fanfare; badge = sparkle; undo = soft reverse whoop; medicine done = calm single bell; "nothing passed" = none or neutral tap. **Never** play sounds on red-flag/GP cards, errors, app open or tab changes. Record each sound's source and licence in `docs/sound-credits.md`.
- Smoking, vaping and alcohol tracking: Today has compact quick-log buttons **+ Cigarette**, **+ Vape** (one tap = +1, Undo toast) and **+ Drink** (opens Log drink: Pint / Glass of wine / Spirit or shot / Can or bottle, plus how many). Saved in `consumption_log` (soft delete). Buttons show only if onboarding smoking isn't 'never' (cigarette/vape) or alcohol isn't 'rarely' (drink); Settings can turn each on or off. Optional personal daily limits (`user_profile.cigarette_limit`, `vape_limit`, `drink_limit`; NULL = off) appear as a "Under N (your limit)" row in Daily goals (bar turns brick if over; never counted as a goal "done"). Insights card "Smoking & drinking": this week vs last week, days under limit, and plain-fact comparisons with heartburn and stools from the user's own logs. Count drinks as the user logs them; no units/standard-drink maths, no judgement, no advice to quit or cut down.
- Red flags (blood, black stool, diarrhoea 3+ days, trouble swallowing, vomiting with reflux) → show a gentle "see your GP" card. Never diagnose.
- Log heartburn has a "Chest pain" option. Ticking it (and only then) shows: "Chest pain with breathlessness, sweating, or pain spreading to your arm or jaw isn't heartburn. Call 112 or 999." on the form (scrolled into view) and on Saved, with calm Gus and no sound, also if they then tap "No heartburn". Never remove the option or its card.
- Heartburn severity 1–5: Mild, Annoying, Uncomfortable, Bad, Severe. A "No heartburn" button saves severity 0 so symptom-free days count in insights (exclude severity 0 when counting episodes). Reflux triggers to tag: spicy, fried/fatty, alcohol, caffeine, chocolate, citrus/tomato, fizzy drinks, mint, large meals, lying down within 3h of eating.

## Languages

- All user-facing text comes from the language files: screens, reminders, errors, badges, map text, TalkBack labels and safety cards. None is hard-coded, and a test checks it.
- Follow the phone's language if it's Irish or English, otherwise English. Settings has a switch.
- Store codes in the database, never translated words. What the user typed stays as typed.
- Use the shared plural and date helpers. Irish has five plural forms: 1, 2, 3–6, 7–10 and the rest.
- Layout sizes worked out from a word (`lib/layout.ts`) must fit the longest word in both languages.
- Irish written by Claude is a draft until a fluent speaker approves it in `docs/translations.md`. Safety wording needs two checks. No release with drafts.
- A test fails if a text is missing in either language.

## Irish market

- Point to a GP, pharmacist, the HSE and 112/999. Use euro and Irish/British spelling.
- Food tags suit what people eat in Ireland; Tony approves each new one. Never rename a saved key.

## Discussion area (later stage)

- No account code before the data protection impact assessment (`docs/dpia.md`) is signed off. It covers accounts, posts, the toilet map, location and every supplier.
- Supabase in the Ireland region, with row-level security on every table.
- Public topics, posts and replies, read by logged-in members only. No private messages, real names or photo uploads.
- Sign up, log in, reset password, log out, and delete account and posts: in the app, and deletion also from a web page.
- Before a first post: accept the community rules and give clear consent, because posts may reveal health information.
- Report and block for posts and users, moderator tools, and approval for a new member's first posts.
- Every topic shows a "not medical advice" notice. A response guide covers posts from someone in crisis.

## Toilet map (later stage, after accounts)

- Anyone can view it. Only logged-in users can add, correct, confirm or report a toilet.
- Fields: name, location, opening hours, cost, wheelchair access, Radar key, baby changing, last confirmed date. Unknown stays unknown, never guessed.
- A new toilet shows "not confirmed" until a second user confirms it. Keep an edit history so changes can be reversed; when an account is deleted, its edits stay with no link to the person. Limit new entries per user per day.
- Public toilets and places that welcome the public only. No private homes, no photos.
- Ask for location only when the user taps "Near me". Work out distances on the phone. Never store the location, link it to an account or add it to logs. Say that the map supplier sees which area is shown.
- A list view gives TalkBack users the same facts.
- Toilet data stays separate from the log database.
- Start with council open data: check and record each licence, and show the credit. No OpenStreetMap toilet data until Tony decides on its share-alike licence.

## Website review (loobly.ie)

Before the loobly.ie coming-soon page goes live (and before any later change to it goes live), review it. I'm in Ireland, so use GDPR and the Irish ePrivacy Regulations. Don't change any files during the review.

1. List every cookie, script, font, embed and third party that loads, and what data each one gets.
2. Tell me if I need a cookie banner. If so, what could I remove so I don't?
3. Check the waitlist form: email only, clear wording on what people are signing up for, nothing pre-ticked, link to the privacy notice.
4. Draft a privacy notice: who I am, what I collect, why, legal basis, who processes it, how long I keep it, people's rights, how to unsubscribe, and the right to complain to the Data Protection Commission.
5. Check alt text, contrast, keyboard use, labels and button names.
6. Flag any health claim, or any claim I can't back up.
7. List every image and font with its source and licence.

Give me a list of problems, worst first, and what I need to decide.

## Public repo

- The GitHub repo is public. Never commit secrets, keys, keystores, `.env` files, real user data or real health data (seed data must be fake).
- The RevenueCat public SDK key and the Supabase publishable key may live in app config. The RevenueCat secret key, Supabase service-role key and AI API key live only in Supabase/EAS/GitHub secrets.
- Before suggesting a commit, check the diff for anything secret-looking and warn me.

## Accounts and paywall

- Tracking and viewing the toilet map work fully without an account. For logs, the phone is the user: private answers in `user_profile`, data in the encrypted SQLite DB.
- Login is only for the discussion area and for changing the toilet map. A community profile (`community_profile`, on the server) has a nickname and a picture from a set. It's never linked to `user_profile`, logs or purchases.
- 16+ only. Signing up asks for age again and can't be skipped.
- Purchases are tied to the user's Google Play account via RevenueCat (anonymous app user ID). "Restore purchases" in Settings brings Pro back after a reinstall or on a new phone. No login.
- All gating goes through one hook, `useEntitlement()` in `lib/entitlement.ts`, returning `{ isPro, loading }`. Never check purchases anywhere else. Until the paywall ships, it returns `isPro: true` in dev and `false` in prod with nothing gated.
- Free tier: all logging, undo, reminders, medicines, basic Insights (chart, healthy days, badges), CSV/JSON export. Never paywall logging, safety cards or deleting/exporting your own data.
- Pro (later): AI pattern analysis, food-trigger and heartburn reports, doctor PDF, 2-week experiments, encrypted backup/restore.
- The AI proxy (Supabase Edge Function) must verify the RevenueCat entitlement server-side before calling the model. Never trust an `isPro` flag sent from the app.
- Restoring Pro does not restore data: the SQLCipher key is in the Android Keystore and isn't backed up. Data moves between phones only through the encrypted backup file (passphrase chosen by the user). Say this clearly in Settings.
- There's no cloud backup or sync of logs, with or without an account.
