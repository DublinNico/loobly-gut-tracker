// =============================================================================
// app/intro.tsx: the first-launch intro (Stage 2b, FR-26 #33)
// -----------------------------------------------------------------------------
// Shown ONCE, the very first time the app opens (app/_layout.tsx decides),
// on yellow #FFD23F, in light and dark. docs/animations.md 1 and 2:
//
//   Screen 1 (1.3s): Gus drops in from high up, squashes as he lands (light
//                    buzz), waves twice, starts to bob.
//   Screen 2 (1.4s): Gus shrinks up into place, the "Loobly" name pops
//                    in, then "Get to know your gut" rises in.
//   Exit (0.4s): Gus and the name fade out, then the yellow fades to Today's top
//   colour (the same yellow, or night blue), so Today fades in without a jump.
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
import { Pressable, StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { INTRO_GUS_SIZE, NameScreen } from '@/components/IntroNameScreen';
import { Mascot } from '@/components/Mascot';
import { useLanguage } from '@/hooks/useLanguage';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { markIntroSeen } from '@/db/db';
import { scrollTodayToTopNext } from '@/lib/todayScroll';
import { useTheme } from '@/hooks/useTheme';
import { fixedColors, spacing } from '@/theme';

/** How long each screen shows (docs/animations.md 1 and 2). */
export const SCREEN_1_MS = 1300;
export const SCREEN_2_MS = 1400;
/** Reduce Motion: screen 2, still, for this long. */
export const STILL_MS = 1000;
/** The hand-over to Today: content fades out, yellow fades to Today's top colour. */
export const EXIT_MS = 400;

const out = Easing.out(Easing.cubic);

export default function IntroScreen() {
  const { t } = useLanguage();
  const { colors, mode } = useTheme();
  const db = useSQLiteContext();
  const reduceMotion = useReduceMotion();
  // Reduce Motion starts (and stays) on screen 2. Turned on mid-intro, it moves
  // to screen 2 for good (set during render, not in an effect): turning it off
  // again never replays screen 1, and screen 2 stays still (IntroNameScreen).
  const [screen, setScreen] = useState<1 | 2>(reduceMotion ? 2 : 1);
  if (reduceMotion && screen === 1) setScreen(2);
  const leftRef = useRef(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [leaving, setLeaving] = useState(false);
  // The exit: content fades out (and shrinks a touch), then a layer in
  // Today's top colour fades in over the yellow. Reduce Motion: fades only, no shrink.
  const contentFade = useSharedValue(1);
  const contentScale = useSharedValue(1);
  const pageFade = useSharedValue(0);
  // Unmounted (e.g. the app closed) while "seen" was saving: don't navigate.
  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false; // mounted again (Fast Refresh, StrictMode run cleanup, then this)
    return () => {
      unmountedRef.current = true;
      clearTimeout(exitTimer.current);
    };
  }, []);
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
    if (unmountedRef.current) return;
    scrollTodayToTopNext(); // land on the top of Today, wherever it was scrolled
    // Today then fades in on the same colour, so there's no jump.
    // Always ends on Today, like a real first launch. Played from the dev
    // gallery, Today is already underneath: go back down to it (closing the
    // gallery too) instead of adding a second Today.
    exitTimer.current = setTimeout(
      () => (router.canGoBack() ? router.dismissTo('/(tabs)') : router.replace('/(tabs)')),
      EXIT_MS,
    );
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
      accessibilityLabel={t('intro.spoken')}>
      {/* Dark icons on the yellow; then whatever suits Today. */}
      <StatusBar style={leaving && mode === 'dark' ? 'light' : 'dark'} />
      <Animated.View style={contentStyle}>
        {/* Reduce Motion (even if turned on mid-intro): screen 2, still. */}
        {screen === 1 ? (
          <Mascot mood="waving" size={INTRO_GUS_SIZE} animation="intro" playKey={1} />
        ) : (
          <NameScreen still={reduceMotion} />
        )}
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.topToday }, pageStyle]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: fixedColors.yellow, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
});
