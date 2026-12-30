// =============================================================================
// app/intro.tsx: the first-launch intro (Stage 2b, FR-26 #33)
// -----------------------------------------------------------------------------
// Shown ONCE, the very first time the app opens (app/_layout.tsx decides),
// on olive #4E7A22. docs/animations.md 1 and 2:
//
//   Screen 1 (1.3s): Gus drops in from high up, squashes as he lands (light
//                    buzz), waves twice, starts to bob.
//   Screen 2 (1.4s): Gus shrinks up into place, the white "Loobly" name pops
//                    in, then "Get to know your gut" rises in.
//   Exit (0.4s): Gus and the name fade out, then the olive fades to Today's
//   off-white page colour, so Today fades in on the same colour (no jump).
//   Then: remembered as seen (user_profile.intro_seen_at) and on to Today
//   (onboarding takes Today's place when it's built).
//
// - Tap anywhere skips straight on (Scenario 3).
// - Reduce Motion: screen 2 only, still, for 1s (Scenario 4).
// - No sound (CLAUDE.md: never on app open).
// - If saving "seen" fails, it still goes on: the worst case is seeing the
//   intro once more next time.
// =============================================================================

import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { ASPECT, Mascot } from '@/components/Mascot';
import { Wordmark } from '@/components/Wordmark';
import { useReduceMotion } from '@/lib/motion';
import { markIntroSeen } from '@/db/db';
import { colors, spacing } from '@/theme';

/** How long each screen shows (docs/animations.md 1 and 2). */
export const SCREEN_1_MS = 1300;
export const SCREEN_2_MS = 1400;
/** Reduce Motion: screen 2, still, for this long. */
export const STILL_MS = 1000;
/** The hand-over to Today: content fades out, olive fades to the page colour. */
export const EXIT_MS = 400;

const GUS_SIZE = 150;
const pop = Easing.bezier(0.3, 1.3, 0.5, 1);
const bouncy = Easing.bezier(0.3, 1.6, 0.5, 1);
const out = Easing.out(Easing.cubic);

export default function IntroScreen() {
  const db = useSQLiteContext();
  const reduceMotion = useReduceMotion();
  // Reduce Motion starts (and stays) on screen 2.
  const [screen, setScreen] = useState<1 | 2>(reduceMotion ? 2 : 1);
  const leftRef = useRef(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [leaving, setLeaving] = useState(false);
  // The exit: content fades out (and shrinks a touch), then a page-coloured
  // layer fades in over the olive. Reduce Motion: fades only, no shrink.
  const contentFade = useSharedValue(1);
  const contentScale = useSharedValue(1);
  const pageFade = useSharedValue(0);
  useEffect(() => () => clearTimeout(exitTimer.current), []);
  // Run the exit animation once leaving starts.
  useEffect(() => {
    if (!leaving) return;
    contentFade.value = withTiming(0, { duration: 200, easing: out });
    if (!reduceMotion) contentScale.value = withTiming(0.96, { duration: 200, easing: out });
    pageFade.value = withDelay(100, withTiming(1, { duration: EXIT_MS - 100, easing: Easing.inOut(Easing.quad) }));
  }, [leaving, reduceMotion, contentFade, contentScale, pageFade]);
  // Styles come after the effect that changes their values (React Compiler rule).
  const contentStyle = useAnimatedStyle(() => ({ opacity: contentFade.value, transform: [{ scale: contentScale.value }] }));
  const pageStyle = useAnimatedStyle(() => ({ opacity: pageFade.value }));

  /** On to the app, once only (a tap and the timer can both get here). */
  const finish = useCallback(async () => {
    if (leftRef.current) return;
    leftRef.current = true;
    setLeaving(true);
    try {
      await markIntroSeen(db);
    } catch {
      // Not saved: the intro shows once more next launch. Never block the app.
    }
    // Today then fades in on the same off-white colour, so there's no jump.
    // Opened from the dev gallery: go back to it (no second Today behind it).
    exitTimer.current = setTimeout(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)')), EXIT_MS);
  }, [db]);

  // The timeline: screen 1, then screen 2, then on. Reduce Motion: 1s still.
  useEffect(() => {
    if (reduceMotion) {
      const t = setTimeout(finish, STILL_MS);
      return () => clearTimeout(t);
    }
    const toTwo = setTimeout(() => setScreen(2), SCREEN_1_MS);
    const done = setTimeout(finish, SCREEN_1_MS + SCREEN_2_MS);
    return () => {
      clearTimeout(toTwo);
      clearTimeout(done);
    };
  }, [reduceMotion, finish]);

  return (
    <Pressable
      style={styles.screen}
      onPress={finish}
      accessibilityRole="button"
      accessibilityLabel="Loobly. Get to know your gut. Tap to skip.">
      {/* Light icons on olive; dark ones once the page colour takes over. */}
      <StatusBar style={leaving ? 'dark' : 'light'} />
      <Animated.View style={contentStyle}>
        {screen === 1 ? (
          <Mascot mood="onOlive" size={GUS_SIZE} animation="intro" playKey={1} />
        ) : (
          <NameScreen still={reduceMotion} />
        )}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.page, pageStyle]} />
    </Pressable>
  );
}

/** Screen 2's Gus is smaller; he starts at screen 1's size so the swap can't be seen. */
const NAME_GUS_SIZE = GUS_SIZE * 0.8;
const START_SCALE = GUS_SIZE / NAME_GUS_SIZE; // 1.25
/** First guess at how far above the centre screen 2's Gus sits (measured once laid out). */
const START_Y_GUESS = 74;

/**
 * How far to push screen 2's Gus down so he starts in the middle of the
 * screen, where screen 1 left him. He sits at the top of a column that's
 * centred on the screen, so: half the column, minus half of himself.
 */
export function nameGusStartY(columnHeight: number): number {
  return columnHeight / 2 - (NAME_GUS_SIZE * ASPECT) / 2;
}

/** Screen 2: Gus shrinks up, the name pops in, the tagline rises in. */
function NameScreen({ still }: { still: boolean }) {
  // Where screen 1 left Gus: the middle of the screen. Screen 2's Gus is at
  // the top of the column, so he starts pushed down by half the column minus
  // half of himself (measured on layout; text size can change the column).
  const [startY, setStartY] = useState<number | null>(null);
  // Starting values (skipped when still).
  const gusY = useSharedValue(still ? 0 : START_Y_GUESS);
  const gusScale = useSharedValue(still ? 1 : START_SCALE);
  const nameScale = useSharedValue(still ? 1 : 0.4);
  const nameFade = useSharedValue(still ? 1 : 0);
  const tagY = useSharedValue(still ? 0 : 8);
  const tagFade = useSharedValue(still ? 1 : 0);

  useEffect(() => {
    if (still || startY === null) return;
    gusY.value = startY;
    gusY.value = withTiming(0, { duration: 600, easing: pop });
    gusScale.value = withTiming(1, { duration: 600, easing: pop });
    nameScale.value = withDelay(250, withTiming(1, { duration: 550, easing: bouncy }));
    nameFade.value = withDelay(250, withTiming(1, { duration: 550, easing: out }));
    tagY.value = withDelay(600, withTiming(0, { duration: 400, easing: out }));
    tagFade.value = withDelay(600, withTiming(1, { duration: 400, easing: out }));
  }, [still, startY, gusY, gusScale, nameScale, nameFade, tagY, tagFade]);

  const gusStyle = useAnimatedStyle(() => ({ transform: [{ translateY: gusY.value }, { scale: gusScale.value }] }));
  const nameStyle = useAnimatedStyle(() => ({ opacity: nameFade.value, transform: [{ scale: nameScale.value }] }));
  const tagStyle = useAnimatedStyle(() => ({ opacity: tagFade.value, transform: [{ translateY: tagY.value }] }));

  return (
    <View
      style={styles.name}
      testID="intro-name-screen"
      onLayout={(e) => {
        if (startY === null) setStartY(nameGusStartY(e.nativeEvent.layout.height));
      }}>
      <Animated.View style={gusStyle} testID="intro-name-gus">
        {/* Still here: only the shrink moves him (the idle drop-in would repeat screen 1). */}
        <Mascot mood="onOlive" size={NAME_GUS_SIZE} />
      </Animated.View>
      <Animated.View style={nameStyle}>
        <Wordmark width={220} />
      </Animated.View>
      <Animated.View style={tagStyle}>
        <AppText weight="black" color="white" style={styles.tagline}>
          Get to know your gut
        </AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.olive, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  name: { alignItems: 'center', gap: spacing.md },
  page: { backgroundColor: colors.bg },
  tagline: { textAlign: 'center' },
});
