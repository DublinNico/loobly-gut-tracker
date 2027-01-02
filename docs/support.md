# Loobly support playbook

How to answer users when something goes wrong. It covers **only features that exist today** (Stages 0–11, as of 2027-01-01). Planned features are listed under [To write later](#to-write-later).

The app isn't on the Play Store yet. This playbook is written now so it's ready for launch, and every stage updates it (see `docs/definition-of-done.md`).

## Rules for every reply

- **We can't see anyone's logs.** No analytics, no crash reporting, and logs never leave the phone (CLAUDE.md). Everything we know comes from what the user tells us. Today there's no server at all. When the optional community ships, we will be able to see accounts, posts and toilet edits, but still never logs: say so plainly.
- **Never ask for health details.** Don't ask what they logged, what their stools looked like or which medicines they take. If they share it anyway, don't quote it back and don't keep it longer than needed.
- **Only ask for:** phone model, Android version, Loobly version, what they tapped, and the exact words on the screen.
- **Never diagnose or comment on doses.** For health questions: "Please talk to your GP or pharmacist." For chest pain with breathlessness, sweating, or pain spreading to the arm or jaw: "Call 112 or 999."
- **If there's no fix today, say so.** Don't invent workarounds and don't promise dates.
- **Never tell users to uninstall or clear the app's storage** unless they accept losing every entry. Their data exists only on that phone.
- **Contact channel:** [support email: not set up yet].

## Tiers

| Tier | Meaning | What I do |
|---|---|---|
| 1 | Help page answer | Reply with the steps below. No investigation needed. |
| 2 | I need to look into it | Ask for phone, Android version, app version and the exact on-screen words. Try to reproduce it. Add a test if it's a bug. |
| 3 | Incident | Several users, or anything after an update that stops the app opening, loses entries or hides a safety card. Follow the [incident plan](#incident-plan-bad-release). |

## Problems (features that exist today)

### "I logged it by mistake."
- **Likely cause:** the entry was saved. Right after saving, the Saved screen offers "Logged by mistake? Undo" (`app/saved.tsx`). After that, today's entries are on the Today tab: a tap on one shows **Edit** and **Delete** (`app/(tabs)/index.tsx`, Stage 4).
- **Fix:**
  1. If you're still on the Saved screen, tap **Logged by mistake? Undo**. The form opens again with the same choices: change them and tap **Save**, or tap **X** and then **Discard**.
  2. Otherwise, open **Today**, tap the entry, then **Edit** (change it and tap **Save**) or **Delete** (then **Delete** again to confirm).
  3. For an earlier day, open **History**, tap the day, then the entry, then **Edit** or **Delete** in the same way (Stage 9a). Edit keeps the entry's day and time. To add something forgotten, tap the day, then **+ Add to this day** (Stage 9b). To change an entry's time, delete it and add it again.
- **Tier:** 1

### "An entry disappeared."
- **Likely cause:** one of these.
  - **Undo was tapped on Saved.** The entry is hidden, not deleted: the row stays on the phone with `deleted_at` set (`db/queries.ts` `softDeleteStool`). If they then tapped **Discard** on the pre-filled form, it stays hidden.
  - **The app was reinstalled, or its storage was cleared** in Android Settings. That creates a new, empty database, and the old encryption key is gone too (`db/key.ts`).
  - **It was deleted on Today or in History** (Delete, then Delete again), or, for a check-in, with **Delete this check-in** on the check-in screen. Hidden the same way as Undo; the row stays on the phone.
  - **It's from an earlier day.** Today only lists the current day's entries (the phone's own date), so older ones are in **History**: tap the day (`app/(tabs)/history.tsx`).
- **Fix:**
  1. Ask whether they tapped Undo, reinstalled the app or cleared its storage. Don't ask what the entry was.
  2. After Undo or Delete: there's no restore button today. The entry is still on the phone, but the app can't bring it back yet. They can log it again.
  3. After a reinstall or cleared storage: there's no fix. The data was only on that phone.
- **Tier:** 2 (to work out which case it is). Tier 3 if several people report it after an update.

### "The app won't open" / "It says Something went wrong, with a Retry button"
- **Likely cause:** the splash screen waits for the fonts and the database (`app/_layout.tsx`). If either fails, the app shows "Something went wrong" with **Retry** (in Irish: "Chuaigh rud éigin mícheart", **Bain triail eile as**), and a technical line under it: ask for that line. Causes found in the code:
  - **A database update (migration) failed.** It rolls back and tries again next launch, and entries from before stay (`db/db.ts` `initDatabase`; TC-EN04-14).
  - **"The saved database key is damaged."** (`db/key.ts`). The app refuses to make a new key, because that would lock the user out of their entries for good.
  - **"This build has no database encryption, so Loobly will not store health data."** (`db/db.ts`). That's a broken release on our side: Tier 3.
  - **The fonts failed to load** (`app/_layout.tsx`).
  - **The phone's storage may be full.** This is possible but not confirmed from the code.
- **Fix:**
  1. Tap **Retry**.
  2. Close Loobly fully (swipe it away from recent apps) and open it again.
  3. Restart the phone.
  4. Free up some space: **Settings → Storage**.
  5. Don't uninstall Loobly or clear its storage: that deletes every entry.
  6. Still not opening? Send us the exact words on the screen, plus your phone model, Android version and Loobly version.
  7. For the "key is damaged" message there's no fix today. Say so.
- **Tier:** 2. Tier 3 if it starts after an update or more than one person reports it.

### "I got a new phone and my data is gone."
- **Likely cause:** entries live only on the old phone, in an encrypted database. The key is in the Android Keystore, which isn't backed up or copied to a new phone (`db/key.ts`). There's no account to sign in to, and backup/restore isn't built yet (FR-22, planned for Pro).
- **Fix:**
  1. There's no way to move entries to a new phone today. Say so clearly.
  2. If the old phone hasn't been reset, the entries are still on it.
  3. Encrypted backup and restore is planned for a later update. Don't promise a date.
- **Tier:** 1. See [Known risks](#known-risks-no-reports-yet): on a new phone the app may also fail to open.

### "Save is greyed out." / "Save meal is greyed out." / "Done is greyed out."
- **Likely cause:** on Log stool, no stool type is picked yet (`app/log-stool.tsx`). On Log meal, no meal type is picked yet (Breakfast, Lunch, Dinner or Snack), or nothing is ticked under **What was in it? (food and drink)** (`app/log-meal.tsx`, #56). Both are needed: a description, "Large meal" or "Lay down within 3 hours after" alone isn't enough. There's no grey hint line on these screens. On Log heartburn, no severity (1–5) is picked yet (`app/log-reflux.tsx`); there's no grey line there.
- **Fix:**
  1. Log stool: tap the type that matches best, or **Nothing passed** if nothing came out. Tapping the greyed-out Save scrolls to the types.
  2. Log meal: tap the meal type at the top, then tick what was in it, or **None of these** for a plain meal. Tapping the greyed-out button scrolls to whatever is missing.
  3. Log heartburn: tap how bad it is (1–5), or **No heartburn** if there was none.
  4. Mood check-in: pick one of the five faces (`app/check-in.tsx`). Tapping the greyed-out Done scrolls to them. The rest is optional.
  5. An old favourite or recent meal saved with no food tag: **Log it** fills in the form instead of saving. Tick what was in it, then Save meal.
- **Tier:** 1

### "It says Couldn't load this meal / today's meals / your last choices / your check-in."
- **Likely cause:** reading from the phone's database failed for a moment (`app/log-meal.tsx`, `app/log-reflux.tsx`, `app/(tabs)/index.tsx`). Today can also say "Couldn't load today's heartburn logs." or "Couldn't load today's check-in." The check-in screen shows no form until it can read today's answers, so it can't overwrite them (`app/check-in.tsx`). Nothing is lost: a failed read never deletes anything. On Today, stools still show, with a small red triangle on any with Blood or Black. A heartburn entry's triangle can't show while the heartburn logs fail to load, so tap **Try again**.
- **Fix:**
  1. Tap **Try again**.
  2. If it keeps failing, close the app fully and reopen it.
- **Tier:** 1 (Tier 2 if it keeps happening after a restart)

### "How do I log a meal I had before?" / "Where are my favourites?"
- **Likely cause:** past meals show at the top of Log meal, under **Your favourites** and **Recent meals** (up to 3 each), but only meals logged **with a description**, which is how they're named. They don't show when editing a meal (`app/log-meal.tsx`).
- **Fix:**
  1. Tap **Log it** next to the meal. It's logged straight away; logged the wrong one? Tap **Logged by mistake? Undo** on the Saved screen.
  2. To keep a recent meal handy, tap **Save as favourite** under it. You can also tick **Save as a favourite too** (it appears once you type a description) when logging a new meal.
  3. To take a favourite off the list, tap **Remove** under it, then **Remove** again in the box that asks "Remove this favourite?". Meals you already logged stay. It can show under Recent meals again, if you logged it with a description, didn't undo it, and it's one of your 3 most recent meals.
  5. Names match whatever the case for plain letters (A–Z): "Toast" and "TOAST" are the same meal. Accented capitals (for example "Éclair" and "éclair") are treated as two different meals for now.
  4. A meal isn't listed? Check it had a description, that it wasn't undone or deleted, and that it's one of the 3 most recent.
- **Tier:** 1

### "I can't find the food I ate in the tags."
- **Likely cause:** the tags are fixed groups (dairy, spicy, fried/fatty…), not individual foods (`MEAL_TAGS` in `lib/meal.ts`).
- **Fix:** tick the groups that fit, and tick **None of these** if nothing fits, and type the food in **Describe it (optional)**. There's no way to add your own tag yet.
- **Tier:** 1

### "It says Couldn't save. Please try again." / "Couldn't undo. Please try again."
- **Likely cause:** writing to the database failed (`app/log-stool.tsx`, `app/saved.tsx`). The choices stay on screen, so nothing is lost yet. A full phone storage is one possible reason.
- **Fix:**
  1. Tap the button again.
  2. Free up some space (**Settings → Storage**).
  3. Close Loobly fully, open it and try again.
  4. If it keeps happening, send us your phone model, Android version and Loobly version.
- **Tier:** 1 the first time. 2 if it keeps happening.

### "How do I log heartburn?" / "What's No heartburn for?"
- **Likely cause:** Today → the **Heartburn** button opens the form (`app/log-reflux.tsx`). Pick how bad it was (1–5), tick anything that fits, then **Save**.
- **Fix:**
  1. **Save** stays grey until a severity (1–5) is picked.
  2. **No heartburn** saves a heartburn-free check for today. Those days help insights compare good days with bad ones. It isn't counted as an episode.
  3. If something was already picked, No heartburn asks "Save no heartburn instead?" first; **Keep editing** keeps the choices.
  4. Food triggers (spicy, alcohol, a large meal, lying down after eating…) go on **Log meal**, not here.
- **Tier:** 1

### "How does the mood check-in work?" / "Can I check in twice?"
- **Likely cause:** there's one check-in per day. The **Mood** button on Today opens today's check-in again if there is one (`app/check-in.tsx`).
- **Fix:**
  1. Today → **Mood**, pick a face, then **Done**. Stress, sleep and movement are optional.
  2. To change it later the same day, tap **Mood** again (or **Edit** in Today's log), then **Done**. It replaces the earlier answers.
  3. Sleep shows "–" until they tap − or +. **Clear** removes the answer; tapping a picked stress or movement answer again removes that one.
  4. To remove the whole check-in, tap **Mood**, then **Delete this check-in** (or **Delete** in Today's log), then **Delete** to confirm.
- **Tier:** 1. Don't ask how they've been feeling.

### "Why did I get a 'Contact your GP soon' card after logging heartburn?"
- **Likely cause:** **Trouble swallowing** or **Vomiting** was ticked (`lib/reflux.ts` `refluxNotes`). The card shows on the form as soon as one is ticked, then on Saved. On Today, that entry just shows a small red warning triangle. It's information only; Gus stays calm and no sound plays.
- **Fix:**
  1. Explain the card appears whenever one of those is ticked. It isn't a diagnosis.
  2. Repeat its advice: contact their GP soon, especially if it keeps happening.
  3. Don't ask what happened. Don't reassure or interpret it.
  4. If they describe chest pain with breathlessness, sweating, or pain spreading to the arm or jaw: **call 112 or 999**. Ticking **Chest pain** on the heartburn screen says the same.
- **Tier:** 1

### "How do I log water?" / "I added a glass of water by mistake."
- **Likely cause:** each tap on the **Water** circle on Today adds one 250 ml glass straight away (`app/(tabs)/index.tsx`). The total shows under it. There's no Undo bar: tapping that total opens a small sheet that fixes a wrong tap at any time today (`components/WaterControls.tsx`).
- **Fix:**
  1. Tapped by mistake? Tap the amount under the Water circle, then **Remove a glass**: it removes the newest glass. Tap it again for each glass, then **Done**.
  2. To start the day's water again, tap the amount, then **Remove all water today** (or **press and hold** the Water circle), then tap **Remove all** in the box that asks first. With TalkBack: the circle's actions menu has all of these. This can't be undone; they can add the glasses again by tapping the Water circle.
  3. Glasses don't appear in **Today's log**; only the total does. That's by design.
  4. The glass size is fixed at 250 ml for now.
- **Tier:** 1

### "How do I change my water goal?" / "Why did Gus pop up?"
- **Likely cause:** water is counted in glasses of 250 ml, and the goal starts at 8 glasses (2 L). Tapping the amount under the Water circle, then **Change your goal**, opens **Daily water goal**: pick 4 to 16 glasses, then **Save**. When today's water reaches the goal, Gus pops up once that day to say well done (`components/GoalCelebration.tsx`).
- **Fix:**
  1. To change the goal: tap the amount under Water, then **Change your goal**, pick an amount, tap **Save**. **Cancel** keeps the old one.
  2. To close Gus's popup: tap **Thanks, Gus** or anywhere outside it. It shows once a day only, even if they remove a glass and add it again; setting a different goal lets it show again when the new goal is reached.
  3. If a doctor has given them a fluid limit, they should follow it; the app never suggests an amount.
- **Tier:** 1

### "How do the streak and XP work?" / "My streak or XP went down."
- **Likely cause:** both are counted from the entries that are there now (`lib/streak.ts`, `lib/xp.ts`), so **Undo** or **Delete** takes that entry's XP back, and can lower the streak.
- **Fix:**
  1. **Streak** (flame): days in a row with at least one log of any kind, water included. Today doesn't break it until the day is over; a whole day with no log starts it again.
  2. **XP** (star): 10 for each stool, meal, heartburn log and check-in. Water gives 10 once a day, not per glass. Changing an entry doesn't change it.
  3. Saved shows no streak, XP or new badge beside a GP card. That's by design; the entry still counts.
  4. "–" means the numbers couldn't be read. Leave Today and come back; if it stays, close Loobly fully and reopen it.
  5. Forgot to log on a day? Open **History**, tap that day, then **+ Add to this day**. It counts for the streak and XP like any other entry.
- **Tier:** 1

### "How do I get badges?" / "A badge I had is locked again."
- **Likely cause:** badges are counted from the entries that are there now (`lib/badges.ts`), like XP, so **Undo** or **Delete** can lock one again.
- **Fix:**
  1. **Insights** lists every badge, how to earn it and how far along you are. For First log, All-rounder and XP badges, logging again earns it back. For a streak badge, add the deleted day's entry back: **History**, tap that day, then **+ Add to this day**. Or build a new streak of that length.
  2. Streak badges use your longest streak ("Best"), so missing a day never takes one away.
  3. Saved says "New badge" when that entry earns one. Two cases have no message, though the badge still shows on Insights: a badge earned by a glass of water, and one earned by an entry with a GP card.
  4. Badges are only for logging, never for a "good" stool or for drinking more.
- **Tier:** 1

### "How do I read the chart on Insights?" / "Why does it say out of 6?"
- **Likely cause:** the chart (`components/BarChart.tsx`) shows this week or this month. Each bar is one kind of stool that day, with its average type; taller is looser.
- **Fix:**
  1. **"5 healthy days out of 6"** counts only days with a stool log. Days with no log are left out, not counted as bad. A healthy day has only types 3 and 4.
  2. Two bars on one day means two kinds of stool. They're never averaged together.
  3. A **very short bar** marks a day with **Nothing passed**. That day counts as logged, but not as healthy.
  4. **Heartburn** is the number of days with heartburn, and **Average sleep** comes from the mood check-in. Both follow Week/Month. "Not logged" means there's nothing to count yet.
  5. "Couldn't load your insights"? Tap **Try again**. Nothing is lost.
- **Tier:** 1. Don't comment on what their chart shows; for worries, suggest their GP.

### "Gus says he's looking for patterns" / "Is this food bad for me?"
- **Likely cause:** Gus compares meals with a food and meals without it, over the last 90 days. He needs at least 5 of each, and heartburn or stool logs to go with them.
- **Fix:**
  1. Log meals with their food tags, and tap **No heartburn** on good days. A day with no heartburn log is unknown, so it isn't counted.
  2. "Nothing stands out so far" means there were enough logs, but no clear difference.
  3. A pattern can be chance, and doesn't show the cause. Never say a food is bad for them or to stop eating it: suggest their GP or pharmacist.
- **Tier:** 1

### "It says Couldn't add water / Couldn't load today's water."
- **Likely cause:** writing or reading the phone's database failed for a moment. A failed add is taken back off the total, so the total stays correct.
- **Fix:**
  1. Tap the **Water** circle again, or **Try again** under the message.
  2. If it keeps failing, free up some space (**Settings → Storage**), then close Loobly fully and reopen it.
- **Tier:** 1 (Tier 2 if it keeps happening after a restart)

### "I logged that nothing came out, but there's no type."
- **Likely cause:** that's by design. **Nothing passed** saves no stool type (`passed = 0`). It counts as a log for the day, but not as a bowel movement.
- **Fix:** nothing to fix. Explain that it's saved.
- **Tier:** 1

### "Why did I get a 'Worth a chat with your GP' card?"
- **Likely cause:** **Blood** or **Black** was ticked (`lib/stool.ts` `hasRedFlag`, `components/GpCard.tsx`). The card shows on the Log stool form as soon as either is ticked (new logs and edits), and again on Saved after a new log. On Today that entry just shows a small red triangle. The card is information only. Gus stays calm instead of cheering, and no sound plays.
- **Fix:**
  1. Explain that the card appears whenever Blood or Black is ticked. It isn't a diagnosis.
  2. Repeat the card's advice: it's worth mentioning to their GP, especially if it happens again.
  3. Don't ask what they saw. Don't reassure or interpret it.
  4. If it was ticked by mistake and they're still on the Saved screen: **Logged by mistake? Undo**, untick it and **Save**.
  5. If they describe chest pain with breathlessness, sweating, or pain spreading to the arm or jaw: **call 112 or 999**.
- **Tier:** 1

### "How do I turn dark mode on or off?"
- **Likely cause:** the app follows the phone's own light or dark setting until they tap the switch (`components/DarkModeSwitch.tsx`, `hooks/useTheme.tsx`).
- **What to tell them:**
  1. Tap the switch at the top of **Today** (sun = light, moon = dark). It changes straight away and is kept on the phone.
  2. If it says the choice couldn't be saved, it works until the app closes; restart the phone and choose again.

### "I saw a green screen with Gus and the Loobly name when I first opened the app."
- **Likely cause:** the first-launch intro (`app/intro.tsx`, FR-26). It plays once only, then goes to Today. "Seen" is kept in `user_profile.intro_seen_at`.
- **Fix:**
  1. Tapping anywhere skips it.
  2. To see it again: Android Settings > Apps > Loobly (or Expo Go) > Storage > **Clear data**. Warn first: this deletes **all** their logs on the phone.
  3. With Reduce Motion (Remove animations) on, it's a still screen for 1 second.
- **Tier:** 1

### "It asked 'Discard this log?'"
- **Likely cause:** they tried to leave the form (X or Back) with choices that weren't saved, or with a form that Undo had filled in (`app/log-stool.tsx`).
- **Fix:**
  1. **Keep editing** goes back to the form with every choice kept.
  2. **Discard** closes it without saving.
- **Tier:** 1

### "It says This entry was deleted, so it can't be changed."
- **Likely cause:** they tapped **Edit** on an entry that was deleted or undone meanwhile (for example in another screen still open). `updateStool` never changes an undone entry (`db/queries.ts`).
- **Fix:** close the form with **X**. The entry is gone from Today; if it should be there, log it again.
- **Tier:** 1

### "I'm stuck on the Saved screen and Continue does nothing."
- **Likely cause:** a known rare timing problem. Tapping X or Back at the exact moment Save is working can leave the Saved screen with nothing behind it (found in the PR #42 review; not fixed yet).
- **Fix:**
  1. Press the phone's Back button, or close Loobly fully and open it again.
  2. The entry was saved.
- **Tier:** 2 (log it so we know how often it happens).

## Known risks (no reports yet)

- **The app may not open on a new phone after Android restores a backup.** `app.json` doesn't set `android.allowBackup`, and Expo's default is on. Once encryption is on, Android could copy the database file to a new phone without its key, and the app would show "Something went wrong" on every launch. This must be fixed in `app.json` before the first release build. Until then: say there's no fix, and only suggest clearing storage if they accept starting fresh. The restored copy can't be read without its key anyway.

- **An entry made between midnight and 01:00 in Irish summer could show on the day before.** Only for stool entries saved before the v2 update (Stage 3b), which have no stored offset and are read as UTC. Every such entry so far is development data made in winter, so no real user is affected. Entries saved since v2 keep their own offset.

## Incident plan: bad release

For a release that makes the app fail to open (failed migration), loses or hides entries, or stops a safety card showing (GP card).

**How I find out**
- The app has no analytics or crash reporting, on purpose. So:
- User emails ([support email]) and Play Store reviews: check them daily for the first week after every release.
- Play Console → **Android vitals** (crash and "app not responding" rates Google collects from phones whose owners agreed to share diagnostics) and the **pre-launch report**.
- Before every release, I update my own phone from the previous version and check that entries, Saved, Undo and the GP card still work.

**How I stop the rollout**
- Every release goes out as a staged rollout, starting at 5–10% of users.
- Play Console → Release → Production → **Halt rollout**. That stops more phones getting the update. Phones that already updated keep the bad version until a fix ships.
- There are no over-the-air updates (EAS Update isn't set up), so the fix is a new build with a higher version code.
- Not set up yet: Play Console listing, EAS builds and staged rollout. All are needed before launch.

**What I tell users**
- Reply to every report, and put the same note in the fix's "What's new":
  > Thanks for telling us. The latest Loobly update has a problem that [stops the app opening / hides some entries / doesn't show the GP card]. [Your entries are still on your phone.] Please don't uninstall Loobly or clear its storage, as that would delete your entries for good. We're fixing it and will update the app as soon as the fix is ready.
- Only say entries are safe if we know they are. Never ask for health details.

**How I fix it**
- **Failed migration:** never edit the old migration. Add a new one that fixes forward. A failed migration rolls back and retries, so data from before it stays (TC-EN04-14). Test: install the previous release, add fake data, update to the fix, check that the entries and counts match.
- **Lost or hidden entries:** undone entries are soft-deleted, so the rows are still there. If a bad query hid live entries, fixing the query brings them back. If a migration really removed data, it can't be recovered (there's no backup), so say so honestly.
- **Missing safety card:** top priority, released as a hotfix. Add or extend a test (TC-FR17-01) so it can't break again.
- **Afterwards:** add a test for the bug, an RTM row, a CHANGELOG entry and a note in this file, then resume the staged rollout.

## To write later

Add a section for each of these when its stage is built:
- 5-second Undo toast on cigarettes, vapes and medicine doses (water uses − instead, since Stage 7)
- Local day and timezone handling, for travel. Stored since Stage 3b: each entry keeps the phone's UTC offset from when it was saved, so a later trip doesn't move it to another day. Entries logged from Today are saved at the time Save is pressed, so a poo at 23:50 saved at 00:10 shows on the next day. First visible in Today (Stage 4)
- Hiding tags by diet (onboarding); renaming a favourite
- Removing water from an earlier day, and a custom glass size
- Medicines and dose reminders (never comment on doses)
- Detailed food and heartburn reports (Pro)
- Reminders, quiet hours and the notification permission
- Onboarding and the 16+ age gate
- Smoking, vaping and drink tracking
- Sounds and haptics
- Pro, the paywall and Restore purchases
- CSV/JSON export
- Encrypted backup and restore, and moving to a new phone
- Settings
- Changing language, and a mistake in the Irish
- Accounts: signing up, resetting a password, deleting an account (in the app and on the web), and "I logged in but my logs aren't there" (logging in never backs up logs)
- Discussion area: reports, blocks, a post waiting for approval or removed, and the response guide for posts from someone in crisis
- Toilet map: wrong or closed toilets, "not confirmed", and location permission
