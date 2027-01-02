# Loobly animations

The spec for every animation in the app. Build them with **react-native-reanimated** and **react-native-svg**; no animation files or extra libraries. Shapes come from `assets/svg/gus/*.svg`. Timings follow the Motion rules in `CLAUDE.md`.

## How to build them

- **One mascot component:** `components/Mascot.tsx`, `<Mascot mood="happy | waving | cheering | thinking | okay | meh | sad" animation="idle | intro | cheer | none" playKey={number} size={number} />`. Gus is the same on every screen, in light and dark. An animation plays only while `playKey` is not 0; a new `playKey` replays it. Moods only swap the eyes, mouth and arms; the body is shared. (Still to build: `drop`.)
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

Screen: yellow background (#FFD23F, in light and dark), `<Mascot mood="waving" animation="intro" playKey={1} />` (`app/intro.tsx`).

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
| 250–800ms | wordmark (dark green "Loobly" SVG) | scale 0.4 → 1, opacity 0 → 1 | `bouncy` |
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

Plays once when the Saved screen opens after a stool, a meal or "No heartburn" (`app/saved.tsx`). Never with a red flag or a heartburn episode: then Gus is calm, with no confetti or buzz. Keep it short; CONTINUE and Undo work immediately.

Gus uses `<Mascot mood="cheering" animation="cheer" playKey={1} />`, the same cheer as 5b (crouch, jump, land squash, hop, sprout settles after him), plus:

| Time | Part | Change | Easing |
|---|---|---|---|
| 0ms | — | `Haptics.notificationAsync(Success)` | — |
| 0–640ms | `armL`, `armR` | swing ±15°, opposite to each other, 4 swings, then rest | `gentle` |
| 0–900ms | confetti (`components/Confetti.tsx`) | 10 small pieces from behind Gus: each moves out to its own end point (−110…110, −90…40), rotates 180–360°, falls 20, fades out over the last 300ms | `out` |
| 300–550ms | This week, "+10 XP" and a new badge | scale 0.9 → 1, opacity 0 → 1 (`components/PopIn.tsx`; also after a heartburn episode, never beside a GP card) | `pop` |

Confetti colours: yellow, coral and white (`theme.ts` names `yellow`, `hard`, `white`). Shapes: 12×6 rounded rectangles and 4–5 radius dots.

**Reduce Motion:** no jump, arm swing or confetti; the buzz stays (haptics have their own setting).

## 5b. Water goal reached: cheering Gus popup (#53)

Plays when a tap on the Water circle takes today's total to the goal, once a day (`components/GoalCelebration.tsx`). The screen behind dims (scrim, ~200ms fade). "Thanks, Gus", a tap outside or Back closes it at once, even mid-animation.

Gus uses `<Mascot mood="cheering" animation="cheer" playKey={key} />` (CLAUDE.md Motion: Gus).

| Time | Part | Change | Easing |
|---|---|---|---|
| 0ms | — | `Haptics.notificationAsync(Success)` | — |
| 0–100ms | `gus` | crouch: scaleX 1.08, scaleY 0.9 | `out` |
| 100–250ms | `gus` | jump: translateY 0 → −24, stretched (scaleX 0.94, scaleY 1.08) | `out` |
| 250–400ms | `gus` | down to 0 | `in` |
| 400–450ms | `gus` | land squash: scaleX 1.12, scaleY 0.86 | `out` |
| 400–520ms | `gus` | hop up 10 | `out` |
| 450–570ms | `gus` | rebound: scaleX 0.97, scaleY 1.04 | `gentle` |
| 520–700ms | `gus` | settle to 0 | `gentle` |
| 570–700ms | `gus` | scale back to 1 | `gentle` |
| 100–250ms | `sprout` | lags: tips back −10° as he rises | `out` |
| 250–400ms | `sprout` | swings forward to 8° as he lands, and holds there | `gentle` |
| 700–900ms | `sprout` | settles to 0°, after his body has settled | `gentle` |
| 0–900ms | confetti (`components/Confetti.tsx`) | the §5 burst: 10 pieces from behind Gus | `out` |

**Reduce Motion:** the popup fades in; no jump or confetti. The haptic stays.
**TalkBack:** reads the message and the Thanks button (the dimmed area isn't a stop; Back closes it).

## 6. Thinking Gus (empty states, e.g. "No logs yet")

| Part | Change | Timing |
|---|---|---|
| `pupils` | translate (0, 0) → (2, −3), hold 1.2s, back | 4s loop, `gentle` |
| `gus` | tilt: rotate 0° → −4° → 0° | 4s loop, `gentle` |

**Reduce Motion:** still.

## 7. Quick-log confirm: tick pulse (the Water circle, + Cigarette, + Vape)

| Time | Change | Easing |
|---|---|---|
| 0–100ms | the picture fades out | linear |
| 0–180ms | white tick draws in (`strokeDashoffset` path length → 0) | `out` |
| 0–300ms | button scale 1 → 1.06 → 1 | `pop` |
| 0ms | `Haptics.impactAsync(Light)` | — |
| 900ms | tick fades out, the picture fades back in | 150ms |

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

## 9. Insights: the dots pop in

When the chart first shows and whenever Week/Month changes. Not each time the tab opens: a tab change is a frequent action.

| Change | Timing |
|---|---|
| each dot scale 0 → 1, opacity 0 → 1 (`components/PopIn.tsx`) | 250ms, a small overshoot |
| stagger, left to right | 40ms a day in a week, 8ms in a month |
| the lines fade in | 250ms, after 300ms |

**Reduce Motion:** everything is simply there.

## 10. Small UI motion

| What | Change | Timing |
|---|---|---|
| Modal or sheet opens | background dims (the `scrim` token), sheet slides up | 200ms, `out` |
| Undo toast | slides up 16 and fades in; slides down and out after 5s | 200ms in, 150ms out |
| Button press | a slightly different shade, no movement | instant |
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
