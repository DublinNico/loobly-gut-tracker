<p align="center"><img src="docs/readme/hero.svg" width="100%" alt="Loobly: get to know your gut. Gus, a green kidney bean, waves."></p>

<p align="center"><b>A friendly, private poo and gut-health tracker for Android.</b></p>

<p align="center">
  <a href="https://github.com/DublinNico/loobly-gut-tracker/actions/workflows/ci.yml"><img src="https://github.com/DublinNico/loobly-gut-tracker/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <img src="https://img.shields.io/badge/Expo-SDK_58-AE9B56" alt="Expo SDK 58">
  <img src="https://img.shields.io/badge/TypeScript-6-7E9DC1" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Android-in_development-4C8F84" alt="Android, in development">
</p>

Log your stools, meals, heartburn, water and mood in a few taps, and build a picture of your gut over time. **Gus the bean** keeps you company with streaks, XP and daily goals. Everything you log stays on your phone: no account, no analytics.

**Status:** in development. It isn't on Google Play yet, and the website (loobly.ie) is on its way.

> [!IMPORTANT]
> Loobly is not a medical device and doesn't give medical advice. Always talk to your GP or pharmacist about symptoms and medicines.

## A day in Loobly

<p align="center"><img src="docs/readme/day.svg" width="720" alt="Example day: a 5 day streak and 240 XP. A gold Log stool button sits above a daily goals ring with 3 of 4 done, and tiles for meals, water, heartburn and mood."></p>

## Features

These all work today:

- **Log a stool:** the seven Bristol types as simple drawings, symptoms such as straining or pain, and a "Nothing passed" button
- **Log a meal:** food and drink tags, plus favourites and recent meals you can log again
- **Log heartburn:** how bad it was, what you felt, when it started and what helped, or "No heartburn" so the good days count too
- **Track water:** one tap adds a glass, and you choose your own daily goal
- **Daily check-in:** mood, stress, sleep and movement; only the mood is needed
- **Streaks, XP and daily goals:** worked out from your own logs, never made up
- **Badges:** eight milestones for logging, such as a 7-day streak, with your progress towards each
- **Undo everywhere:** undo a new log straight away, and edit or delete any entry later
- **History:** look back at any week or month, and add something you forgot
- **Light and dark:** matches your phone, with a switch at the top of Today
- **Safety cards:** signs such as blood, or trouble swallowing with heartburn, show a gentle "see your GP" card. Loobly never diagnoses
- **Insights:** a chart of your week or month, and how many days were healthy
- **Built for everyone:** screen reader labels, large text, strong contrast and Reduce Motion support

**Coming next:** the whole app in Irish and English, then medicines with reminders, and onboarding.

**Planned for launch in Ireland:** an optional discussion area, and a map of public toilets that users keep up to date. You'll only need an account to join the discussion or change the map. Tracking will never need one, and your logs will stay on your phone either way.

## The Bristol stool scale

Loobly uses the seven-type scale that doctors use too. Gus is happiest with a 3 or a 4.

<p align="center"><img src="docs/readme/bristol.svg" width="720" alt="The Bristol stool scale: types 1 and 2 are constipated, 3 and 4 healthy, 5 soft, 6 and 7 diarrhoea. Gus cheers above types 3 and 4."></p>

## How logging works

Pick a type and save. If it was a mistake, Undo reopens the form with your choices filled in. Closing with unsaved choices asks first.

<p align="center"><img src="docs/readme/flow.svg" width="100%" alt="Animated Log stool flow: pick a type, Save, the entry is added to the database on the phone, then the Saved screen and Continue back to Today. Undo hides the entry and opens the form again, filled in. X or Back with something picked asks Discard this log? If a save or an undo fails, the app says so and you can try again."></p>

## Screens

These are the real screens, filled with made-up entries. They show in dark if you use GitHub in dark mode.

| Today | Log a stool | Log a meal |
|:---:|:---:|:---:|
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/today-dark.png"><img src="docs/screenshots/today.png" width="220" alt="Today with streak, XP, Gus, the Log stool button, the daily goals ring and tiles for each log"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/log-stool-dark.png"><img src="docs/screenshots/log-stool.png" width="220" alt="Log stool screen with Bristol types 1 to 7, and Nothing passed beside Save"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/log-meal-dark.png"><img src="docs/screenshots/log-meal.png" width="220" alt="Log meal screen with food tags"></picture> |
| **Heartburn** | **Check-in** | **Saved** |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/log-heartburn-dark.png"><img src="docs/screenshots/log-heartburn.png" width="220" alt="Heartburn screen with severity, symptoms and No heartburn"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/check-in-dark.png"><img src="docs/screenshots/check-in.png" width="220" alt="Mood, stress, sleep and movement check-in"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/saved-dark.png"><img src="docs/screenshots/saved.png" width="220" alt="Saved screen with Gus cheering, streak and XP"></picture> |
| **History** | | |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/history-dark.png"><img src="docs/screenshots/history.png" width="220" alt="History with a week calendar, a picked day and its entries"></picture> | | |

<details>
<summary><b>Planned screens: medicines, insights, reminders and onboarding</b></summary>

These are designs, so the finished screens may differ a little.

| Medicines | Insights | Reminders |
|:---:|:---:|:---:|
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/medicines-dark.png"><img src="docs/screenshots/medicines.png" width="220" alt="Medicines with injection site picker and as-needed doses"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/insights-dark.png"><img src="docs/screenshots/insights.png" width="220" alt="Insights with a week of stool types, heartburn, sleep, mood and a food pattern"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/reminders-dark.png"><img src="docs/screenshots/reminders.png" width="220" alt="Reminder settings with on/off switches"></picture> |
| **Welcome** | **Age** | **Habits** |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/onboarding-welcome-dark.png"><img src="docs/screenshots/onboarding-welcome.png" width="220" alt="Hi, I'm Gus welcome screen"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/onboarding-age-dark.png"><img src="docs/screenshots/onboarding-age.png" width="220" alt="Age question with 16+ gate"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/onboarding-habits-dark.png"><img src="docs/screenshots/onboarding-habits.png" width="220" alt="Everyday habits question"></picture> |
| **Symptoms** | **Goal** | **Privacy** |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/onboarding-symptoms-dark.png"><img src="docs/screenshots/onboarding-symptoms.png" width="220" alt="Symptoms question"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/onboarding-goal-dark.png"><img src="docs/screenshots/onboarding-goal.png" width="220" alt="Main goal question"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/onboarding-privacy-dark.png"><img src="docs/screenshots/onboarding-privacy.png" width="220" alt="Reminders and privacy step"></picture> |

</details>

<details>
<summary><b>Planned website and full architecture</b></summary>

<img src="docs/screenshots/landing.png" alt="Design for the loobly.ie landing page" width="100%">

<img src="docs/screenshots/architecture.png" alt="Architecture: phone, optional cloud, build and ship" width="100%">

</details>

## Privacy by design

- **On your phone only.** There's no server and no account today, and nothing you log is sent anywhere.
- **That stays true for logs** when the optional community arrives: they'll never be sent to its server or linked to an account ([why](docs/adr/0004-optional-accounts.md)).
- **No analytics or tracking.**
- **Optional AI insights (planned)** will be off until you turn them on, and will send summary numbers, never your raw logs.

## Security

- **Encryption key kept safe.** A random 256-bit key is made on first launch and saved with Android's secure storage. It never goes in a file, a log or the code.
- **No encryption, no health data.** Release builds will use SQLCipher, and the app already refuses to open its database in a release build without it. Development builds aren't encrypted, so use made-up entries.
- **Checked on every pull request.** CI fails if a package the app depends on has a known high or critical vulnerability, unless it's a reviewed exception with a reason and an expiry date.
- **Secrets stay out of the repo.** GitHub secret scanning and push protection are on, and Dependabot opens security updates.
- **Found a problem?** Please follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

## Tech stack

- **App:** Expo SDK 58, React Native, TypeScript and Expo Router
- **Data:** SQLite on the phone (expo-sqlite), with versioned migrations and soft deletes
- **Design:** Nunito, one set of design tokens, and hand-drawn SVG artwork
- **Motion:** Reanimated, always respecting Reduce Motion
- **Testing:** more than 1,000 automated tests with Jest and React Native Testing Library, running the real SQL against an in-memory SQLite. `lib/` and `db/` must keep at least 90% coverage
- **CI:** GitHub Actions runs a dependency audit, lint, a type check and every test on each pull request

## Getting started

### Prerequisites

- Node.js 24 (see [`.nvmrc`](.nvmrc))
- An Android phone with [Expo Go](https://expo.dev/go), on the same Wi-Fi as your computer

### 1. Clone and install

```bash
git clone https://github.com/DublinNico/loobly-gut-tracker.git
cd loobly-gut-tracker
npm ci
```

### 2. Run the app

```bash
npx expo start
```

Scan the QR code with Expo Go. There are no keys or environment variables to set up.

### 3. Run the checks

```bash
npm test            # every test
npm run lint        # code style
npx tsc --noEmit    # type check
```

## Documentation

- [Progress, stage by stage](docs/PROGRESS.md)
- [Architecture](docs/architecture.md) and [decisions (ADRs)](docs/adr/)
- [Data model and insight rules](docs/data-model.md)
- [Testing](docs/testing.md) and [requirements traceability](docs/rtm.md)
- [Animations](docs/animations.md) and [artwork](docs/artwork.md)
- [Definition of Ready](docs/definition-of-ready.md) and [Definition of Done](docs/definition-of-done.md)
- [Changelog](CHANGELOG.md)

## How work is organised

[Issues](https://github.com/DublinNico/loobly-gut-tracker/issues) are user stories, grouped into two-week [milestones](https://github.com/DublinNico/loobly-gut-tracker/milestones). Each story gets its own branch and reaches the protected `main` branch through a pull request. Details are in [CONTRIBUTING](CONTRIBUTING.md).

## Licence

All rights reserved: the code is public for viewing only. See [LICENSE](LICENSE).
