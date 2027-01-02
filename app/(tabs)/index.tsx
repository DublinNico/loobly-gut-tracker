// =============================================================================
// app/(tabs)/index.tsx: the Today tab, the app's home (Stage 4: FR-12 #16
// first part, FR-06 #10 Scenario 2)
// -----------------------------------------------------------------------------
// Layout, top to bottom (docs/REDESIGN.md, Today):
//   (flame) 6 days   (light/dark)   240 XP       <- on yellow, or night blue
//   What's left of today's goals, in one sentence
//   Gus, waving from behind a hill
//   [ Log stool ]                            <- the main button; scrolls with the page
//   (Meals) (Water) (Heartburn) (Mood)       <- rings fill up to the goal; Water logs 250 ml
//   [ Cigarette ] [ Vape ] [ Drink ]
//   Today's log                              <- tap a row for Edit / Delete
//   Settings                                 <- a link
//
// PLACEHOLDERS (dimmed, not tappable, TalkBack says "not built yet"; never a
// made-up number): the Cigarette / Vape / Drink chips (smoking and drinking stage).
//
// Streak and XP (Stage 8): worked out from the live logs (hooks/useProgress.ts),
// and read again after each glass of water too, since water never leaves Today.
//
// Mood (Stage 7b): one check-in per day, so the circle opens
// today's check-in again if there is one, and its ring is empty or full.
//
// No GP card on Today: a red-flag entry shows a small hazard triangle by its
// symptoms. The card itself shows on the Saved screen after logging, and live
// on the Log stool and heartburn forms.
//
// The list and the water total reload every time Today comes into view
// (useFocusEffect), so an entry logged, edited or undone elsewhere shows
// straight away.
//
// Water (Stage 7): a tap on the circle adds a glass; the amount under it opens a
// sheet to remove one, remove all (asks first) or change the goal. No Undo toast:
// the sheet fixes a wrong tap any time. Logic in hooks/useTodayWater.ts, drawing in
// components/WaterControls.tsx. Glasses aren't listed in the timeline (8 rows
// of "Water" would bury the rest).
// =============================================================================

import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { DayLog, type DayListState } from '@/components/DayLog';
import { PillButton } from '@/components/PillButton';
import { HILL, HillTop, hillGusSize } from '@/components/ColourTop';
import { ProgressCircle } from '@/components/ProgressCircle';
import { HabitChips, TodayHeader } from '@/components/TodayParts';
import { Mascot } from '@/components/Mascot';
import { GoalCelebration } from '@/components/GoalCelebration';
import { TextLink } from '@/components/TextLink';
import { WaterControls, WaterProblems } from '@/components/WaterControls';
import { WaterGoalSheet } from '@/components/WaterGoalSheet';
import { listDayEntries } from '@/db/db';
import { CIRCLES_OUT, circleWords } from '@/lib/layout';
import { dailyGoals, dayRange } from '@/lib/today';
import { circleLabel, heartburnCircle, mealsCircle, moodCircle } from '@/lib/todayCircles';
import { todaySentence } from '@/lib/todaySentence';
import { DEFAULT_WATER_GOAL_ML } from '@/lib/water';
import { takeScrollTodayToTop } from '@/lib/todayScroll';
import { useLanguage } from '@/hooks/useLanguage';
import { useNewDay } from '@/hooks/useNewDay';
import { useProgress } from '@/hooks/useProgress';
import { useTabBar } from '@/hooks/useTabBar';
import { makeStyles } from '@/hooks/useTheme';
import { useTodayWater } from '@/hooks/useTodayWater';
import { useWaterGoal } from '@/hooks/useWaterGoal';
import { buttonHeight, screenEdge, spacing, touchTarget, typeScale } from '@/theme';

/** Gus on Today, at most: about two thirds of the screen's width. */
const GUS_MAX = 270;
const GUS_SHARE = 0.655;
/** Today's first fade-in (CLAUDE.md: results within 400ms). */
const FADE_IN_MS = 250;

export default function TodayScreen() {
  const styles = useStyles();
  const { t } = useLanguage();
  const { width, height, fontScale } = useWindowDimensions();
  const topInset = useSafeAreaInsets().top;
  const tabBar = useTabBar().height;
  const db = useSQLiteContext();
  const [list, setList] = useState<DayListState>({ status: 'loading' });

  // ---- Water (Stage 7): + Glass of water, − and Remove all (hooks/useTodayWater.ts) ----
  const water = useTodayWater(db);
  const loadWater = water.load;
  // ---- The water goal (#53): the user's own goal, and the once-a-day popup ----
  // The goal's writes wait for any open water removal (same connection).
  const goal = useWaterGoal(db, { beforeWrite: water.afterRemoval });
  const loadGoal = goal.load;
  // ---- Streak and XP (Stage 8) ----
  const progress = useProgress(db);
  const loadProgress = progress.load;
  const [goalPickerOpen, setGoalPickerOpen] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  // A + just reached the goal (and was saved): show the popup if it hasn't shown today.
  // Each crossing carries its day and goal: one that's out of date (midnight
  // passed, or the goal changed) is ignored, before claiming and again before
  // opening. A later crossing never cancels an earlier claim's popup (only
  // leaving the screen does), so the first one that qualifies always shows.
  const { claimCelebration } = goal;
  const goalNowRef = useRef<number | null>(null);
  useEffect(() => {
    goalNowRef.current = goal.goalMl;
  }, [goal.goalMl]);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const { goalReached } = water;
  useEffect(() => {
    if (goalReached.key === 0) return;
    const { day, goalMl } = goalReached;
    const stillCurrent = () => day === dayRange(new Date()).day && goalMl === goalNowRef.current;
    if (!stillCurrent()) return;
    claimCelebration(day).then((show) => {
      if (show && mountedRef.current && stillCurrent()) setCelebrating(true);
    });
  }, [goalReached, claimCelebration]);

  /** Reads today's entries, water, and the streak and XP. Today = the phone's local day right now. */
  const load = useCallback(async () => {
    loadWater();
    loadGoal();
    loadProgress();
    try {
      setList({ status: 'loaded', ...(await listDayEntries(db, dayRange(new Date()))) });
    } catch {
      setList({ status: 'failed' });
    }
  }, [db, loadWater, loadGoal, loadProgress]);

  /** A water change, then the streak and XP again: the day's first glass can raise both. */
  async function changeWater(change: Promise<void>) {
    await change; // saved or removed (it shows its own error if that failed)
    await loadProgress();
  }

  // Gus's idle animation (docs/animations.md 3): a new key on every focus
  // replays his drop-in; 0 while Today is out of view stops him.
  const [gusKey, setGusKey] = useState(0);
  const gusCount = useRef(0);

  // Every time Today comes into view: after a log, an edit or an Undo.
  // Today keeps its scroll position, except straight after the intro, which
  // always lands on the top (lib/todayScroll.ts).
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useFocusEffect(
    useCallback(() => {
      if (takeScrollTodayToTop()) scrollRef.current?.scrollTo({ y: 0, animated: false });
      load();
      setGusKey(++gusCount.current);
      return () => setGusKey(0);
    }, [load]),
  );

  // Left open past midnight, or back from the background (e.g. the next
  // morning): focus doesn't fire then, and Today would still show yesterday.
  useNewDay(load, load);

  // First show (e.g. straight after the intro): wait until today's entries and
  // water have both answered, then fade everything in together, instead of the
  // sentence and the rings popping in one by one.
  // Local reads take a few ms, so this is a fade, never a spinner. Later
  // visits are already shown, so they don't fade again.
  // Also waits for the water goal, so the ring never flashes a guessed 2 L,
  // and for the streak and XP, so they don't flash "–".
  const ready =
    list.status !== 'loading' &&
    progress.settled &&
    (water.ml !== null || water.loadFailed) &&
    (goal.goalMl !== null || goal.loadFailed);
  // Once shown, Today stays shown (a later reload that briefly forgets the
  // water total mustn't hide it or replay Gus).
  const [shownOnce, setShownOnce] = useState(false);
  if (ready && !shownOnce) setShownOnce(true); // updated during render: React's pattern for "remember this"
  const shown = useSharedValue(0);
  useEffect(() => {
    if (shownOnce) shown.value = withTiming(1, { duration: FADE_IN_MS, easing: Easing.out(Easing.quad) });
  }, [shownOnce, shown]);
  // Today's water as far as we know: null (shown as "–") if the read failed,
  // never an old total from before (e.g. yesterday's, after midnight).
  const waterMl = water.loadFailed ? null : water.ml;
  const fadeIn = useAnimatedStyle(() => ({ opacity: shown.value }));

  const entries = list.status === 'loaded' ? list.entries : [];
  const partial = list.status === 'loaded' && (list.mealsFailed || list.refluxFailed || list.checkInsFailed);
  // Only what loaded counts; anything that failed says so (never 0).
  const loaded = list.status === 'loaded' ? list : null;
  const mealCount = loaded && !loaded.mealsFailed ? entries.filter((e) => e.kind === 'meal').length : null;
  const checkIn = entries.find((e) => e.kind === 'checkin');
  const goals = loaded
    ? dailyGoals({
        stools: entries.filter((e) => e.kind === 'stool').length,
        meals: mealCount,
        waterMl,
        checkIns: loaded.checkInsFailed ? null : checkIn ? 1 : 0,
        waterGoalMl: goal.goalMl,
      })
    : null;
  // What's under each circle, and how full its ring is (Water's is in WaterControls).
  const meals = mealsCircle(t, mealCount);
  const heartburn = heartburnCircle(
    t,
    loaded && !loaded.refluxFailed ? entries.flatMap((e) => (e.kind === 'reflux' ? [e.entry.severity] : [])) : null,
  );
  const mood = moodCircle(t, loaded && !loaded.checkInsFailed ? (checkIn?.entry.mood ?? null) : undefined);
  // Gus gives way on a short phone, so "Log stool" still shows without scrolling:
  // the rest is the pills, three lines of his sentence, the hill, the button and the tab bar.
  const gusSize = hillGusSize({
    windowHeight: height,
    rest:
      topInset + touchTarget + 3 * typeScale.sentence.lineHeight * Math.min(fontScale, 1.15) +
      HILL + buttonHeight + tabBar + 2 * spacing.lg + 2 * spacing.gap,
    max: Math.min(GUS_MAX, width * GUS_SHARE),
  });
  // Large text: two circles a line, so their words have room.
  const circle = circleWords(width, fontScale).perLine === 2 ? styles.half : styles.quarter;

  return (
    // The top colour shows behind the status bar, and until the first fade-in, so
    // the launch screen turns into Today without a jump.
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Animated.View style={[styles.fill, fadeIn]}>
        <ScrollView ref={scrollRef} style={styles.page} contentContainerStyle={styles.scroll}>
          <HillTop
            color="topToday"
            night
            gusSize={gusSize}
            style={styles.top}
            // He drops in once Today has faded in, so the drop is seen.
            gus={<Mascot mood="waving" size={gusSize} animation="idle" playKey={shownOnce ? gusKey : 0} />}>
            <TodayHeader streak={progress.streak} xp={progress.xp} />
            <AppText weight="black" variant="sentence" accessibilityRole="header" style={styles.sentence}>
              {list.status === 'loading' ? '' : todaySentence(t, goals, entries.length > 0 || (waterMl ?? 0) > 0, !partial)}
            </AppText>
          </HillTop>

          <View style={styles.content}>
            {/* The screen's one main button. Near the top, so it shows as soon as Today opens. */}
            <PillButton label={t('today.logStool')} size="lg" accessibilityLabel={t('today.logStoolSpoken')} onPress={() => router.push('/log-stool')} />

            <View>
              <View style={styles.circles} testID="today-circles">
                <View style={circle}>
                  <ProgressCircle
                    name={t('today.meals')}
                    icon="meal"
                    color="meals"
                    {...meals}
                    accessibilityLabel={circleLabel(t, t('today.logMeal'), meals)}
                    onPress={() => router.push('/log-meal')}
                  />
                </View>
                <WaterControls
                  ml={waterMl}
                  goalMl={goal.goalMl}
                  confirmKey={water.confirmKey}
                  error={water.error}
                  onAdd={() => changeWater(water.add(goal.goalMl))}
                  onRemoveLast={() => changeWater(water.removeLast())}
                  onRemoveAll={() => changeWater(water.removeAll())}
                  onChangeGoal={() => setGoalPickerOpen(true)}
                  style={circle}
                />
                <View style={circle}>
                  <ProgressCircle
                    name={t('kinds.reflux')}
                    icon="heartburn"
                    color="yellow"
                    {...heartburn}
                    accessibilityLabel={circleLabel(t, t('today.logHeartburn'), heartburn)}
                    onPress={() => router.push('/log-reflux')}
                  />
                </View>
                <View style={circle}>
                  <ProgressCircle
                    name={t('kinds.checkin')}
                    icon="mood"
                    color="mood"
                    {...mood}
                    accessibilityLabel={circleLabel(t, t('today.logMood'), mood)}
                    onPress={() => router.push('/check-in')}
                  />
                </View>
              </View>
              {/* Retry reads everything, so the streak and XP come back too. */}
              <WaterProblems error={water.error} loadFailed={water.loadFailed} onRetryLoad={load} />
            </View>
            <HabitChips />

            {/* Today's timeline. */}
            <View style={styles.log}>
              <AppText weight="black" variant="heading" accessibilityRole="header">
                {t('today.logTitle')}
              </AppText>
              <DayLog list={list} whose="today" emptyText={t('today.logEmpty')} reload={load} />
            </View>

            <TextLink label={t('settings.title')} onPress={() => router.push('/settings')} />

            {/* Development builds only: the old component gallery and DB tools. */}
            {__DEV__ ? (
              <PillButton label="Component gallery (dev only)" variant="second" onPress={() => router.push('/gallery')} />
            ) : null}
          </View>
        </ScrollView>
      </Animated.View>

      {/* #53: the goal picker and the "goal reached" popup (each dims Today behind it). */}
      <WaterGoalSheet
        visible={goalPickerOpen}
        goalMl={goal.goalMl ?? DEFAULT_WATER_GOAL_ML}
        onSave={goal.saveGoal}
        onClose={() => setGoalPickerOpen(false)}
      />
      <GoalCelebration visible={celebrating} totalMl={waterMl} onClose={() => setCelebrating(false)} />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.topToday },
  fill: { flex: 1 },
  page: { backgroundColor: colors.page },
  scroll: { paddingBottom: spacing.lg },
  top: { paddingTop: spacing.gap, gap: spacing.gap },
  sentence: { textAlign: 'center' },
  content: { backgroundColor: colors.page, paddingHorizontal: screenEdge, paddingTop: spacing.md + spacing.xs, gap: spacing.lg },
  circles: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.gap, marginHorizontal: -CIRCLES_OUT },
  quarter: { width: '25%', alignItems: 'center' },
  half: { width: '50%', alignItems: 'center' },
  log: { gap: spacing.xs },
}));
