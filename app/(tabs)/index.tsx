// =============================================================================
// app/(tabs)/index.tsx: the Today tab, the app's home (Stage 4: FR-12 #16
// first part, FR-06 #10 Scenario 2)
// -----------------------------------------------------------------------------
// Layout, top to bottom (docs/REDESIGN.md, Today):
//   Today            (flame) 6 days   240 XP   (light/dark)
//   Gus  [ a full sentence about today ]
//   [ Log stool ]                            <- the main button; scrolls with the page
//   Daily goals  3 of 4   (ring)             <- stool, 3 meals, water, mood
//   [ Meals ] [ Water ]                      <- + on Water: one tap = 250 ml
//   [ Heartburn ] [ Mood ]
//   [ Cigarette ] [ Vape ] [ Drink ]
//   Today's log                              <- timeline: Edit / Delete
//
// PLACEHOLDERS (dimmed, not tappable, TalkBack says "not built yet"; never a
// made-up number): the Cigarette / Vape / Drink chips (smoking and drinking stage).
//
// Streak and XP (Stage 8): worked out from the live logs (hooks/useProgress.ts),
// and read again after each glass of water too, since water never leaves Today.
//
// Mood (Stage 7b): one check-in per day, so the tile opens today's check-in
// again if there is one, and the goal is 0/1 or 1/1.
//
// No GP card on Today: a red-flag entry shows a small hazard triangle by its
// symptoms. The card itself shows on the Saved screen after logging, and live
// on the Log stool and heartburn forms.
//
// The list and the water total reload every time Today comes into view
// (useFocusEffect), so an entry logged, edited or undone elsewhere shows
// straight away.
//
// Water (Stage 7): the Water tile's +, its − (newest glass) and a long press
// for "Remove all water today" (asks first). No Undo toast: − fixes a wrong
// tap any time. Logic in hooks/useTodayWater.ts, drawing in
// components/WaterControls.tsx. Glasses aren't listed in the timeline (8 rows
// of "Water" would bury the rest).
// =============================================================================

import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { DayLog, type DayListState } from '@/components/DayLog';
import { PillButton } from '@/components/PillButton';
import { DailyGoals, HabitChips, SpeechBubble, TodayHeader } from '@/components/TodayParts';
import { TodayTile } from '@/components/TodayTile';
import { Mascot } from '@/components/Mascot';
import { GoalCelebration } from '@/components/GoalCelebration';
import { WaterControls } from '@/components/WaterControls';
import { WaterGoalSheet } from '@/components/WaterGoalSheet';
import { listDayEntries } from '@/db/db';
import { dailyGoals, dayRange, todayGreeting } from '@/lib/today';
import { tilesInOneColumn } from '@/lib/layout';
import { heartburnTile, mealsTile, moodTile, tileLabel } from '@/lib/todayTiles';
import { DEFAULT_WATER_GOAL_ML } from '@/lib/water';
import { takeScrollTodayToTop } from '@/lib/todayScroll';
import { useProgress } from '@/hooks/useProgress';
import { useTabBar } from '@/hooks/useTabBar';
import { makeStyles } from '@/hooks/useTheme';
import { useTodayWater } from '@/hooks/useTodayWater';
import { useWaterGoal } from '@/hooks/useWaterGoal';
import { screenEdge, spacing } from '@/theme';

const GUS_SIZE = 72;
/** Today's first fade-in (CLAUDE.md: results within 400ms). */
const FADE_IN_MS = 250;

export default function TodayScreen() {
  const styles = useStyles();
  const oneColumn = tilesInOneColumn(useWindowDimensions().fontScale);
  const { space } = useTabBar(); // the room the floating tab bar takes up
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

  // Back from the background (e.g. the next morning): focus doesn't fire
  // then, so reload here too, or Today would still show yesterday.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => sub.remove();
  }, [load]);

  // First show (e.g. straight after the intro): wait until today's entries and
  // water have both answered, then fade everything in together, instead of the
  // goals and Gus's bubble popping in one by one and pushing the tiles down.
  // Local reads take a few ms, so this is a fade, never a spinner. Later
  // visits are already shown, so they don't fade again.
  // Also waits for the water goal, so the goal row never flashes a guessed 2 L,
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
  // Some of today's entries are missing: no "N entries today" sentence then.
  const partial = list.status === 'loaded' && (list.mealsFailed || list.refluxFailed || list.checkInsFailed);
  // Only what loaded counts; anything that failed shows "–" (never 0).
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
  // The big value on each tile (Water's is in WaterControls).
  const meals = mealsTile(mealCount);
  const heartburn = heartburnTile(
    loaded && !loaded.refluxFailed ? entries.flatMap((e) => (e.kind === 'reflux' ? [e.entry.severity] : [])) : null,
  );
  const mood = moodTile(loaded && !loaded.checkInsFailed ? (checkIn?.entry.mood ?? null) : undefined);
  const tileStyle = oneColumn ? undefined : styles.tile;
  const tileRow = oneColumn ? styles.group : styles.tileRow;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Animated.View style={[styles.fill, fadeIn]}>
        <ScrollView ref={scrollRef} contentContainerStyle={[styles.content, { paddingBottom: space + spacing.md }]}>
          <TodayHeader streak={progress.streak} xp={progress.xp} />

          {/* Gus says how today is going. */}
          <View style={styles.hero}>
            {/* He drops in once Today has faded in, so the drop is seen. */}
            <Mascot mood="happy" size={GUS_SIZE} animation="idle" playKey={shownOnce ? gusKey : 0} />
            {/* Only what we know: no "Nothing logged" while today's water is unknown. */}
            {list.status === 'loaded' && !partial && (waterMl !== null || entries.length > 0) ? (
              <SpeechBubble text={todayGreeting(entries.length, waterMl ?? 0)} />
            ) : null}
          </View>

          {/* The screen's one main button. Near the top, so it shows as soon as Today opens. */}
          <PillButton label="Log stool" size="lg" accessibilityLabel="Log a stool" onPress={() => router.push('/log-stool')} />

          {/* Tapping the water line opens the goal picker. */}
          {goals ? <DailyGoals rows={goals} onPressWater={() => setGoalPickerOpen(true)} /> : null}

          {/* The four tiles, two by two (one under the other with a very large font). */}
          <View style={tileRow}>
            <TodayTile
              name="Meals"
              icon="meal"
              {...meals}
              accessibilityLabel={tileLabel('Log a meal', meals)}
              onPress={() => router.push('/log-meal')}
              style={tileStyle}
            />
            <WaterControls
              ml={waterMl}
              confirmKey={water.confirmKey}
              error={water.error}
              loadFailed={water.loadFailed}
              goalMl={goal.goalMl}
              onAdd={() => changeWater(water.add(goal.goalMl))}
              onRemoveLast={() => changeWater(water.removeLast())}
              onRemoveAll={() => changeWater(water.removeAll())}
              onRetryLoad={load} // everything, so the streak and XP come back too
              style={tileStyle}
            />
          </View>
          <View style={tileRow}>
            <TodayTile
              name="Heartburn"
              icon="heartburn"
              {...heartburn}
              accessibilityLabel={tileLabel('Log heartburn', heartburn)}
              onPress={() => router.push('/log-reflux')}
              style={tileStyle}
            />
            <TodayTile
              name="Mood"
              icon="mood"
              {...mood}
              accessibilityLabel={tileLabel('Mood check-in', mood)}
              onPress={() => router.push('/check-in')}
              style={tileStyle}
            />
          </View>
          <HabitChips />

          {/* Today's timeline. */}
          <View style={styles.log}>
            <AppText weight="extraBold" variant="heading" accessibilityRole="header">
              Today&apos;s log
            </AppText>
            <DayLog list={list} whose="today's" emptyText="Your entries for today will show here." reload={load} />
          </View>

          {/* Development builds only: the old component gallery and DB tools. */}
          {__DEV__ ? (
            <PillButton
              label="Component gallery (dev only)"
              variant="second"
              onPress={() => router.push('/gallery')}
            />
          ) : null}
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
  safe: { flex: 1, backgroundColor: colors.page },
  fill: { flex: 1 },
  content: { paddingHorizontal: screenEdge, paddingTop: spacing.md, gap: spacing.gap },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.gap, minHeight: GUS_SIZE },
  group: { gap: spacing.gap },
  tileRow: { flexDirection: 'row', gap: spacing.gap },
  // Half the row each. `flex: 1` would start from each tile's own padding, and the
  // Water tile's outer box has none, so it came out narrower than Meals.
  tile: { flexBasis: '45%', flexGrow: 1, flexShrink: 1 },
  log: { gap: spacing.gap, marginTop: spacing.gap }, // spacing.lg from the tiles: a new group
}));
