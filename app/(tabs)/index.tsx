// =============================================================================
// app/(tabs)/index.tsx: the Today tab, the app's home (Stage 4: FR-12 #16
// first part, FR-06 #10 Scenario 2)
// -----------------------------------------------------------------------------
// Layout, top to bottom, as in the wireframe (Main.png). All inside the
// ScrollView; the tab bar stays pinned:
//   (flame) 5   (star) 240 XP   (drop) 1.2 L   <- stats bar
//   Gus  [ a full sentence about today ]     <- speech bubble
//   Daily goals  2 of 4                      <- stool, 3 meals, 2 L water, mood
//   [ Stool ] [ Meal ] [ Heartburn ]         <- coloured log tiles
//   [ Mood        ] [ + Glass of water   (−) ]        <- + Glass of water: one tap = 250 ml
//   [ Cigarette ] [ Vape ] [ Drink ]         <- habit chips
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
// Water (Stage 7): the + Glass of water tile, its − (newest glass) and a long press
// for "Remove all water today" (asks first). No Undo toast: − fixes a wrong
// tap any time. Logic in hooks/useTodayWater.ts, drawing in
// components/WaterControls.tsx. Glasses aren't listed in the timeline (8 rows
// of "Water" would bury the rest).
// =============================================================================

import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { ChunkyButton } from '@/components/ChunkyButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { LogTile } from '@/components/LogTile';
import { DailyGoals, HabitChips, SpeechBubble, StatsBar } from '@/components/TodayParts';
import { Mascot } from '@/components/Mascot';
import { TimelineItem } from '@/components/TimelineItem';
import { GoalCelebration } from '@/components/GoalCelebration';
import { WaterControls } from '@/components/WaterControls';
import { WaterGoalSheet } from '@/components/WaterGoalSheet';
import {
  listDayEntries,
  softDeleteCheckIn,
  softDeleteMeal,
  softDeleteReflux,
  softDeleteStool,
  type DayEntries,
  type DayEntry,
} from '@/db/db';
import { dailyGoals, dayRange, todayGreeting } from '@/lib/today';
import { DEFAULT_WATER_GOAL_ML } from '@/lib/water';
import { takeScrollTodayToTop } from '@/lib/todayScroll';
import { useProgress } from '@/hooks/useProgress';
import { useTodayWater } from '@/hooks/useTodayWater';
import { useWaterGoal } from '@/hooks/useWaterGoal';
import { colors, spacing, typeScale } from '@/theme';

// Layout numbers from the wireframe (Main.png).
const SCREEN_EDGE = spacing.md + spacing.xs; // 20
const TILE_GAP = spacing.sm + spacing.xs; // 12
/** Today's first fade-in (CLAUDE.md: results within 400ms). */
const FADE_IN_MS = 250;
/** A tile narrower than this squashes its word ("Heartburn"): wrap instead. */
const TILE_MIN_WIDTH = 104;

/** The log screen that edits each kind of entry. */
const EDIT_SCREEN = {
  stool: '/log-stool',
  meal: '/log-meal',
  reflux: '/log-reflux',
  checkin: '/check-in',
} as const satisfies Record<DayEntry['kind'], string>;

/** How Delete hides each kind of entry (soft delete). */
const SOFT_DELETE = {
  stool: softDeleteStool,
  meal: softDeleteMeal,
  reflux: softDeleteReflux,
  checkin: softDeleteCheckIn,
} as const satisfies Record<DayEntry['kind'], unknown>;

/** The list: still loading, loaded (maybe without one kind), or the read failed. */
type ListState =
  | { status: 'loading' }
  | ({ status: 'loaded' } & DayEntries)
  | { status: 'failed' };

export default function TodayScreen() {
  const db = useSQLiteContext();
  const [list, setList] = useState<ListState>({ status: 'loading' });
  // The entry waiting for "Delete this entry?", or null when the dialog is closed.
  const [pendingDelete, setPendingDelete] = useState<DayEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Instant guard against a double tap (state only updates on the next render).
  const deletingRef = useRef(false);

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

  /** "Delete": soft delete (the row is kept, hidden everywhere), then reload. */
  async function confirmDelete() {
    const item = pendingDelete;
    setPendingDelete(null);
    if (!item || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setError(null);
    try {
      await SOFT_DELETE[item.kind](db, item.entry.id);
      await load();
    } catch {
      setError("Couldn't delete. Please try again.");
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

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
  // Goals count only what loaded; anything that failed shows "–" (never 0).
  const goals =
    list.status === 'loaded'
      ? dailyGoals({
          stools: entries.filter((e) => e.kind === 'stool').length,
          meals: list.mealsFailed ? null : entries.filter((e) => e.kind === 'meal').length,
          waterMl,
          checkIns: list.checkInsFailed ? null : entries.filter((e) => e.kind === 'checkin').length,
          waterGoalMl: goal.goalMl,
        })
      : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Animated.View style={[styles.fill, fadeIn]}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
          {/* Group 1: streak, XP and water today. */}
          <StatsBar streak={progress.streak} xp={progress.xp} waterMl={waterMl} />

          {/* Group 2: Gus says how today is going. */}
          <View style={styles.hero}>
            {/* He drops in once Today has faded in, so the drop is seen. */}
            <Mascot mood="happy" size={72} animation="idle" playKey={shownOnce ? gusKey : 0} />
            {/* Only what we know: no "Nothing logged" while today's water is unknown. */}
            {list.status === 'loaded' && !partial && (waterMl !== null || entries.length > 0) ? (
              <SpeechBubble text={todayGreeting(entries.length, waterMl ?? 0)} />
            ) : null}
          </View>

          {/* Group 3: daily goals. */}
          {/* Tapping the water row opens the goal picker. */}
          {goals ? <DailyGoals rows={goals} onPressWater={() => setGoalPickerOpen(true)} /> : null}

          {/* Group 4: the log tiles (stool first, the main goal), then the habit chips. */}
          <View style={styles.group}>
            <View style={styles.tileRow}>
              <LogTile
                label="Stool"
                icon="stool"
                variant="oliveLight"
                accessibilityLabel="Log a stool"
                onPress={() => router.push('/log-stool')}
                style={styles.tile}
              />
              <LogTile
                label="Meal"
                icon="meal"
                variant="terracotta"
                accessibilityLabel="Log a meal"
                onPress={() => router.push('/log-meal')}
                style={styles.tile}
              />
              <LogTile
                label="Heartburn"
                icon="heartburn"
                variant="mustard"
                accessibilityLabel="Log heartburn"
                onPress={() => router.push('/log-reflux')}
                style={styles.tile}
              />
            </View>
            <View style={styles.tileRow}>
              <LogTile
                label="Mood"
                icon="mood"
                variant="berry"
                accessibilityLabel="Mood check-in"
                onPress={() => router.push('/check-in')}
                style={styles.tile}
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
                style={styles.tile}
              />
            </View>
            <HabitChips />
          </View>

          {/* Group 5: today's timeline. */}
          <View style={styles.group}>
            <AppText weight="black" style={styles.subtitle} accessibilityRole="header">
              Today&apos;s log
            </AppText>
            {error ? (
              <AppText color="brickText" accessibilityLiveRegion="polite">
                {error}
              </AppText>
            ) : null}
            {list.status === 'failed' ? (
              <>
                <AppText color="brickText">Couldn&apos;t load today&apos;s log.</AppText>
                <ChunkyButton label="Try again" variant="outline" onPress={load} />
              </>
            ) : null}
            {list.status === 'loaded' && list.mealsFailed ? (
              <>
                <AppText color="brickText">Couldn&apos;t load today&apos;s meals.</AppText>
                <ChunkyButton label="Try again" variant="outline" onPress={load} />
              </>
            ) : null}
            {list.status === 'loaded' && list.refluxFailed ? (
              <>
                <AppText color="brickText">Couldn&apos;t load today&apos;s heartburn logs.</AppText>
                <ChunkyButton label="Try again" variant="outline" onPress={load} />
              </>
            ) : null}
            {list.status === 'loaded' && list.checkInsFailed ? (
              <>
                <AppText color="brickText">Couldn&apos;t load today&apos;s check-in.</AppText>
                <ChunkyButton label="Try again" variant="outline" onPress={load} />
              </>
            ) : null}
            {list.status === 'loaded' && entries.length === 0 && !partial ? (
              <AppText color="muted">Your entries for today will show here.</AppText>
            ) : null}
            {entries.map((item) => (
              <TimelineItem
                key={`${item.kind}-${item.entry.id}`}
                item={item}
                disabled={deleting}
                onEdit={() =>
                  router.push({ pathname: EDIT_SCREEN[item.kind], params: { editId: item.entry.id } })
                }
                onDelete={() => setPendingDelete(item)}
              />
            ))}
          </View>

          {/* Development builds only: the old component gallery and DB tools. */}
          {__DEV__ ? (
            <ChunkyButton
              label="Component gallery (dev only)"
              variant="outline"
              onPress={() => router.push('/gallery')}
            />
          ) : null}
        </ScrollView>
      </Animated.View>

      <ConfirmDialog
        visible={pendingDelete !== null}
        title="Delete this entry?"
        message="It will be removed from today and from your insights."
        cancelLabel="Keep it"
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  // Wireframe spacing: 20 at the screen edges, 24 between groups.
  content: {
    paddingHorizontal: SCREEN_EDGE,
    paddingTop: spacing.md,
    gap: spacing.lg,
    paddingBottom: spacing.xl,
  },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  subtitle: { ...typeScale.body },
  group: { gap: TILE_GAP },
  // Tiles never squash: each keeps a minimum width, and a row that can't
  // fit them (narrow phone, big text) wraps onto the next line instead.
  tileRow: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP },
  tile: { flexGrow: 1, flexBasis: TILE_MIN_WIDTH },
});
