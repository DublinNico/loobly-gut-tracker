// =============================================================================
// app/(tabs)/index.tsx: the Today tab, the app's home (Stage 4: FR-12 #16
// first part, FR-06 #10 Scenario 2)
// -----------------------------------------------------------------------------
// Layout, top to bottom (all inside the ScrollView; the tab bar stays pinned):
//   Gus + "Today" + a full sentence about today's logs
//   LOG A STOOL          <- the screen's one solid (primary) button
//   LOG A MEAL           <- outline (Stage 5)
//   LOG HEARTBURN        <- outline (Stage 6)
//   GP card              <- only if an entry today has a red flag: blood or
//                           black stool, or trouble swallowing / vomiting
//   Today's log          <- the timeline: Edit / Delete on each entry
//
// Only what exists is shown: Mood and Water buttons, streak,
// XP and daily goals join in their own stages (no "coming soon" buttons).
//
// The list reloads every time Today comes into view (useFocusEffect), so an
// entry logged, edited or undone elsewhere shows straight away.
// =============================================================================

import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { ChunkyButton } from '@/components/ChunkyButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { GpCard } from '@/components/GpCard';
import { Mascot } from '@/components/Mascot';
import { TimelineItem } from '@/components/TimelineItem';
import { listDayEntries, softDeleteMeal, softDeleteReflux, softDeleteStool, type DayEntry } from '@/db/db';
import { hasRefluxRedFlag, REFLUX_GP_MESSAGE, REFLUX_GP_TITLE } from '@/lib/reflux';
import { hasRedFlag } from '@/lib/stool';
import { dayRange, todayGreeting } from '@/lib/today';
import { colors, spacing, typeScale } from '@/theme';

/** The list: still loading, loaded (maybe without meals), or the read failed. */
type ListState =
  | { status: 'loading' }
  | { status: 'loaded'; entries: DayEntry[]; mealsFailed: boolean; refluxFailed: boolean }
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

  /** Reads today's entries. Today = the phone's local day right now. */
  const load = useCallback(async () => {
    try {
      const { entries, mealsFailed, refluxFailed } = await listDayEntries(db, dayRange(new Date()));
      setList({ status: 'loaded', entries, mealsFailed, refluxFailed });
    } catch {
      setList({ status: 'failed' });
    }
  }, [db]);

  // Every time Today comes into view: after a log, an edit or an Undo.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  /** "Delete": soft delete (the row is kept, hidden everywhere), then reload. */
  async function confirmDelete() {
    const item = pendingDelete;
    setPendingDelete(null);
    if (!item || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setError(null);
    try {
      const id = item.entry.id;
      await (item.kind === 'meal' ? softDeleteMeal(db, id) : item.kind === 'reflux' ? softDeleteReflux(db, id) : softDeleteStool(db, id));
      await load();
    } catch {
      setError("Couldn't delete. Please try again.");
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  const entries = list.status === 'loaded' ? list.entries : [];
  const showGpCard = entries.some((e) => e.kind === 'stool' && hasRedFlag(e.entry.symptoms));
  const showRefluxGpCard = entries.some((e) => e.kind === 'reflux' && e.entry.severity > 0 && hasRefluxRedFlag(e.entry.tags));
  // Some of today's entries are missing: no "N entries today" sentence then.
  const partial = list.status === 'loaded' && (list.mealsFailed || list.refluxFailed);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Group 1: Gus and today's summary. */}
        <View style={styles.hero}>
          <Mascot mood="happy" size={72} />
          <View style={styles.heroText}>
            <AppText weight="black" style={styles.title} accessibilityRole="header">
              Today
            </AppText>
            {list.status === 'loaded' && !partial ? (
              <AppText color="muted">{todayGreeting(entries.length)}</AppText>
            ) : null}
          </View>
        </View>

        {/* Group 2: the main action. */}
        <View style={styles.group}>
          <ChunkyButton label="LOG A STOOL" size="lg" onPress={() => router.push('/log-stool')} />
          <ChunkyButton label="LOG A MEAL" variant="outline" size="lg" onPress={() => router.push('/log-meal')} />
          <ChunkyButton label="LOG HEARTBURN" variant="outline" size="lg" onPress={() => router.push('/log-reflux')} />
        </View>

        {showGpCard ? <GpCard /> : null}
        {showRefluxGpCard ? <GpCard title={REFLUX_GP_TITLE} message={REFLUX_GP_MESSAGE} /> : null}

        {/* Group 3: today's timeline. */}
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
          {list.status === 'loaded' && entries.length === 0 && !partial ? (
            <AppText color="muted">Your entries for today will show here.</AppText>
          ) : null}
          {entries.map((item) => (
            <TimelineItem
              key={`${item.kind}-${item.entry.id}`}
              item={item}
              disabled={deleting}
              onEdit={() =>
                router.push({
                  pathname: item.kind === 'meal' ? '/log-meal' : item.kind === 'reflux' ? '/log-reflux' : '/log-stool',
                  params: { editId: item.entry.id },
                })
              }
              onDelete={() => setPendingDelete(item)}
            />
          ))}
        </View>

        {/* Development builds only: the old component gallery and DB tools. */}
        {__DEV__ ? (
          <ChunkyButton label="Component gallery (dev only)" variant="outline" onPress={() => router.push('/gallery')} />
        ) : null}
      </ScrollView>

      <ConfirmDialog
        visible={pendingDelete !== null}
        title="Delete this entry?"
        message="It will be removed from today and from your insights."
        cancelLabel="Keep it"
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.lg, paddingBottom: spacing.xl },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroText: { flex: 1, gap: spacing.xs },
  title: { ...typeScale.title },
  subtitle: { ...typeScale.body },
  group: { gap: spacing.sm },
});
