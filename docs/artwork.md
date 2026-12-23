# Loobly artwork

Exported from the Loobly wireframes. All colours come from the Bean pantry palette in `CLAUDE.md`.

## Where it lives in the Expo project

```
assets/
  images/loobly/ ← app icon, adaptive icon, splash, notification icon, favicon
                   (not wired into app.json yet: that happens in the launch-screens stage, FR-26 #33)
  svg/           ← vector sources (Gus is ported into components/Mascot.tsx)
  png/           ← @3x PNGs if a bitmap is ever needed
```

### `images/loobly/` (for app.json, from the launch-screens stage)

| File | Size | Use |
|---|---|---|
| `icon.png` | 1024×1024 | App icon: Gus on olive |
| `adaptive-icon.png` | 1024×1024, transparent | Android adaptive icon foreground (Gus sits inside the safe zone) |
| `monochrome-icon.png` | 1024×1024, transparent | Android 13+ themed icon |
| `splash-gus.png` | 1024×1024, transparent | Native splash image (Gus waving, white outline) |
| `notification-icon.png` | 96×96, white on transparent | Android notification icon |
| `favicon.png` | 48×48 | Web favicon |

Suggested `app.json` settings:

```json
{
  "expo": {
    "icon": "./assets/images/loobly/icon.png",
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/images/loobly/adaptive-icon.png",
        "monochromeImage": "./assets/images/loobly/monochrome-icon.png",
        "backgroundColor": "#4E7A22"
      }
    },
    "web": { "favicon": "./assets/images/loobly/favicon.png" },
    "plugins": [
      ["expo-splash-screen", {
        "image": "./assets/images/loobly/splash-gus.png",
        "imageWidth": 220,
        "resizeMode": "contain",
        "backgroundColor": "#4E7A22"
      }],
      ["expo-notifications", {
        "icon": "./assets/images/loobly/notification-icon.png",
        "color": "#4E7A22"
      }]
    ]
  }
}
```

> **Note:** the `expo-notifications` entry only works once the package is installed with `npx expo install expo-notifications`. It isn't installed yet, so leave that entry out until the reminders stage adds notifications; otherwise the build fails.

## `svg/`

| Folder | Contents |
|---|---|
| `gus/` | Gus moods: `happy` (Today), `waving` (onboarding), `cheering` (Saved), `thinking` (empty states), `on-olive` (launch screens). Most use the viewBox `-8 -16 120 118`, but `cheering` is taller (`-8 -22 120 124`) to fit his raised arms. `components/Mascot.tsx` draws every mood in that taller box, so they swap cleanly. |
| `brand/` | "Loobly" wordmark in olive, white and ink, converted to outlines, so no font is needed |
| `bristol/` | Bristol types 1–7, coloured by zone: terracotta = constipated, olive = healthy, light teal = soft, teal = diarrhoea |
| `icons/` | Tab bar, top bar (streak, XP, water), quick-log buttons, drink types, badge, undo, lock, close, back |
| `mood/` | Check-in faces 1–5 |
| `app/` | Vector sources for the icon, adaptive icon, splash and notification icon |

`components/Mascot.tsx` holds the `gus/*.svg` shapes as react-native-svg elements (`Path`, `Ellipse`, `Circle`), with all five moods. If the artwork changes, update both. Note: `gus-cheering.svg` uses a taller viewBox (`-8 -22 120 124`); Mascot uses that box for every mood so Gus doesn't jump.

## `png/`

The same artwork as PNGs at @3x (for example, Gus is 360 px wide and the icons are 72 px).

## Licence

Original artwork for Loobly. Copyright (c) 2026 Tony Nicoletti. All rights reserved.
