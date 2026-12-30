# Loobly animations

The spec for every animation in the app. Build them with **react-native-reanimated** and **react-native-svg**; no animation files or extra libraries. Shapes come from `assets/svg/gus/*.svg`. Timings follow the Motion rules in `CLAUDE.md`.

## How to build them

- **One mascot component:** `components/Mascot.tsx`, `<Mascot mood="happy | waving | cheering | thinking | onOlive" animation="idle | intro | none" playKey={number} size={number} />`. `onOlive` is a mood (lighter body, white outline, waving arms). An animation plays only while `playKey` is not 0; a new `playKey` replays it. Moods only swap the eyes, mouth and arms; the body is shared. (Still to build: `drop` and `cheer`.)
- **Animated parts:** wrap each moving part in its own `<G>` made animatable with `Animated.createAnimatedComponent(G)`. Parts: `shadow`, `gus` (everything except the shadow), `armL`, `armR`, `sprout`, `eyes`, `pupils`.
- **Pivots:** to rotate or scale a part around a point (x, y), transform it as `translate(x, y)` → rotate/scale → `translate(-x, -y)`. Pivots below are in the Gus SVG's own coordinates.
- **Hooks:** `useSharedValue`, `useAnimatedProps`, `withTiming`, `withSequence`, `withRepeat`, `withDelay`, `Easing.bezier`.
- **When to play:** start in `useFocusEffect`, stop with `cancelAnimation` on blur.
- **Reduce Motion:** check `useReducedMotion()` first. Each animation lists its fallback.
- **Haptics:** call `expo-haptics` at the moments listed, only if the haptics setting is on.
- **Never block taps:** no animation stops the user tapping the next thing.

### Pivot points (Gus SVG coordinates)

| Part | Pivot (x, y) | Used for |
|---|---|---|
| `gus` (whole bean) | 52, 96 (bottom centre) | drop, bob, squash, jump, tilt |
| `shadow` | 52, 97 | grows as Gus lands |
| `armL` | 18, 60 | wave, cheer |
| `armR` | 89, 56 | wave, cheer |
| `sprout` | 54, 7 | sway |
| `eyes` | 59, 46 | blink (scale Y) |
| `pupils` | 59, 48 | look around (translate) |

### Easing names

| Name | Value |
|---|---|
| `bouncy` | `Easing.bezier(0.3, 1.6, 0.5, 1)` (overshoots, then settles) |
| `pop` | `Easing.bezier(0.3, 1.3, 0.5, 1)` |
| `gentle` | `Easing.inOut(Easing.sin)` |
| `out` | `Easing.out(Easing.cubic)` |

---

## 1. Launch intro: Gus drops in and waves (first launch only)

Screen: olive background, `<Mascot mood="onOlive" animation="intro" playKey={1} />` (`app/intro.tsx`).

| Time | Part | Change | Easing |
|---|---|---|---|
| 0–800ms | `gus` | translateY −160 → 0, scale 0.8 → 1, opacity 0 → 1; at 55% squash to scaleX 1.14 / scaleY 0.84, at 75% translateY −10 with scaleX 0.96 / scaleY 1.05, then settle | `bouncy` |
| 0–800ms | `shadow` | scale 0.3 → 1, opacity 0 → 1 | `out` |
| 440ms | — | `Haptics.impactAsync(Light)` as he lands | — |
| 800–1300ms | `armR` | rotate 0° → −22° → 0° → −22° → 0° (two waves, 250ms each way) | `gentle` |
| 900ms on | `gus` | idle bob (see 3) | — |
| 1300ms | — | go to screen 2 | — |

Tap anywhere skips to onboarding. **Reduce Motion:** skip this screen; show screen 2 still for 1s.

## 2. Launch name: Gus shrinks up, the wordmark pops in (first launch only)

| Time | Part | Change | Easing |
|---|---|---|---|
| 0–600ms | `gus` | translateY +90 → 0, scale 1.6 → 1 | `pop` |
| 250–800ms | wordmark (white "Loobly" SVG) | scale 0.4 → 1, opacity 0 → 1 | `bouncy` |
| 600–1000ms | tagline "Get to know your gut" | translateY 8 → 0, opacity 0 → 1 | `out` |
| 1400ms | — | `router.replace` to onboarding | — |

**Reduce Motion:** everything shown still, then onboarding after 1s.

## 3. Today: idle Gus

Every time Today gains focus.

| Part | Change | Timing |
|---|---|---|
| `gus` | short drop-in: translateY −60 → 0 with the same squash as 1 | 600ms, `bouncy`, once |
| `gus` | bob: translateY 0 → −5 → 0 | 2.6s loop, `gentle`, starts after the drop |
| `sprout` | sway: rotate −6° ↔ 6° | 2.2s loop, `gentle` |
| `eyes` | blink: scaleY 1 → 0.1 → 1 | 160ms, every 4s (`withRepeat` + `withDelay`) |

**Reduce Motion:** no drop, bob or sway. Keep the blink only if it doesn't bother the user; otherwise fully still.

## 4. Onboarding: waving Gus

| Part | Change | Timing |
|---|---|---|
| `gus` | bob as in 3 | 2.6s loop |
| `armR` | wave: rotate 0° → −22° → 0°, twice | 1s, then a 2s pause, loop |
| `eyes` | blink as in 3 | every 4s |

**Reduce Motion:** still.

## 5. Saved screen: cheering Gus and confetti

Plays once when the Saved screen opens. Keep it short; CONTINUE works immediately.

| Time | Part | Change | Easing |
|---|---|---|---|
| 0–300ms | `gus` | jump: translateY 0 → −24 → 0 | `out` up, `bouncy` down |
| 300–380ms | `gus` | land squash: scaleX 1.08 / scaleY 0.92 → 1 | `out` |
| 380–630ms | `gus` | small jump: translateY 0 → −14 → 0 | same |
| 0–630ms | `armL`, `armR` | swing ±15°, opposite to each other, 4 swings | `gentle` |
| 0–900ms | confetti | 10 small pieces from behind Gus: each moves out to its own end point (−110…110, −90…40), rotates 180–360°, falls 20, fades out over the last 300ms | `out` |
| 300–550ms | STREAK and XP tiles | scale 0.9 → 1, opacity 0 → 1 | `pop` |
| 300ms | — | `Haptics.notificationAsync(Success)` | — |

Confetti colours: terracotta #E07A4F, teal #5E9AA8, brick #B83A2E, berry #A24C70, mustard #E9B44C, olive #7FAE45. Shapes: 12×6 rounded rectangles and 4–5 radius dots.

**Reduce Motion:** no jump or confetti; tiles fade in over 200ms.

## 6. Thinking Gus (empty states, e.g. "No logs yet")

| Part | Change | Timing |
|---|---|---|
| `pupils` | translate (0, 0) → (2, −3), hold 1.2s, back | 4s loop, `gentle` |
| `gus` | tilt: rotate 0° → −4° → 0° | 4s loop, `gentle` |

**Reduce Motion:** still.

## 7. Quick-log confirm: tick pulse (+ Glass of water, + Cigarette, + Vape)

| Time | Change | Easing |
|---|---|---|
| 0–100ms | button label fades out | linear |
| 0–180ms | white tick draws in (`strokeDashoffset` path length → 0) | `out` |
| 0–300ms | button scale 1 → 1.06 → 1 | `pop` |
| 0ms | `Haptics.impactAsync(Light)` | — |
| 900ms | tick fades out, label and new count fade back in | 150ms |

Tick path (24×24): `M5 12.5l4.5 4.5L19 7.5`, stroke 3, round caps. The count updates straight away; the write to SQLite happens after.

**Reduce Motion:** no scale; the tick appears without drawing.

## 8. Error shake

For a tap that can't go ahead (see the Motion rule in `CLAUDE.md`). One shared hook: `lib/useShake.ts` → `{ shakeStyle, shake() }`.

| Change | Timing |
|---|---|
| translateX 0 → −6 → 6 → −6 → 6 → −3 → 0 | 300ms total, linear steps |
| `Haptics.notificationAsync(Error)` at the start | — |
| message line under the part fades in | 150ms |

**Reduce Motion:** no shake; a brick #B83A2E border and the message.

## 9. Insights: bars grow in

On focus and whenever Week/Month changes.

| Change | Timing |
|---|---|
| each bar scaleY 0 → 1 from its bottom edge | 450ms, `bouncy` |
| stagger | 80ms between bars, left to right |

**Reduce Motion:** bars appear at full height.

## 10. Small UI motion

| What | Change | Timing |
|---|---|---|
| Modal or sheet opens | background dims to 50% ink #3B2A20, sheet slides up | 200ms, `out` |
| Undo toast | slides up 16 and fades in; slides down and out after 5s | 200ms in, 150ms out |
| Chunky button press | moves down 3, bottom edge 5 → 2 | instant on press, 100ms back |
| Chip select | background and border colour change | 120ms |
| Tab change | no animation | — |

**Reduce Motion:** fades only, no sliding.

## Quick reference: haptics

| Moment | Haptic |
|---|---|
| Gus lands (launch) | Impact Light |
| Quick log saved | Impact Light |
| Saved screen | Notification Success |
| Error shake | Notification Error |
| Chip tap | Selection |
