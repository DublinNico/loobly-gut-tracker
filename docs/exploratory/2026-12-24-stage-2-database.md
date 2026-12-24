# Exploratory session: Stage 2 database

- **Date:** 2026-12-24
- **Build:** Expo Go on the reference phone, dev server on the PC (PR #41 branch)
- **Charter:** Try to break the database: fast repeated taps, interrupting a write, no network, reloads, switching screens mid-write.
- **Time:** about 10 minutes

## What I tried

| # | Action | Expected | Result |
|---|---|---|---|
| 1 | Double/triple-tap "Add 14 days of fake data" quickly | Adds once (the button disables while busy), nothing freezes | ✅ As expected |
| 2 | Tap "Add…", then swipe Expo Go away straight away; reopen | Count is all-or-nothing (one transaction), never half an import | ✅ No errors, count sensible |
| 3 | Flight mode, then open the app | Works the same: data is on the phone | ⚠️ **Couldn't test**: app didn't open (see finding 1) |
| 4 | Press `r` in the terminal several times in a row | Reloads cleanly, no red errors | ✅ As expected |
| 5 | Switch tabs while fake data is being added | No crash, count correct when coming back | ✅ As expected |

## Findings

1. **Offline can't be tested in Expo Go.** In Expo Go the app's code is streamed from the dev server over Wi-Fi, so with flight mode on the app can't load at all. That's a limitation of the test setup, not a Loobly bug. **Action:** test offline on the development build (with TC-EN04-05, encryption) and add an RTM row then: "App opens and logs work with no network". A partial check is possible now (flight mode, then Wi-Fi back on: proves no mobile data is needed), but it isn't a true offline test.

No bugs found.

## Ideas for next time

- On the development build: flight mode from a cold start; log, close, reopen, all with no network.
- Stage 3: try to break Undo (double-tap, background the app during the 5-second toast, Undo after the toast is gone).
