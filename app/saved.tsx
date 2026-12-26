// =============================================================================
// app/saved.tsx: the Saved screen, shown after every stool log
// -----------------------------------------------------------------------------
// Layout (Loobly Wireframes, Saved artboard, Stage 3 version):
//   Gus (cheering, or calm after a red flag) · heading · Gus's message
//   GP card (only for blood or black stool, FR-17)
//   pinned: CONTINUE (olive) + "Logged by mistake? Undo"
// Not yet: streak and XP cards, badge progress, confetti and the cheer
// animation. They arrive with streaks and XP, so no made-up numbers now.
//
// Route params: id=<the entry just saved>. With no usable id there's nothing
// to show or undo, so the screen sends you back to the tabs (review fix B).
// =============================================================================

import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { ChunkyButton } from '@/components/ChunkyButton';
import { GpCard } from '@/components/GpCard';
import { Mascot } from '@/components/Mascot';
import { getStool, softDeleteStool } from '@/db/db';
import type { SavedStool } from '@/db/queries';
import { oneParam } from '@/lib/params';
import { hasRedFlag, savedCopy } from '@/lib/stool';
import { colors, spacing, touchTarget } from '@/theme';

export default function SavedScreen() {
  const id = oneParam(useLocalSearchParams<{ id?: string | string[] }>().id);
  // No usable id (e.g. /saved opened directly on web): go to the tabs.
  // Redirect is a component that navigates as soon as it renders.
  if (!id) return <Redirect href="/" />;
  return <SavedContent id={id} />;
}

/** The Saved screen itself, only rendered with a real id. */
function SavedContent({ id }: { id: string }) {
  const db = useSQLiteContext();

  // The entry, read back from the database (the database is the truth).
  const [entry, setEntry] = useState<SavedStool | null>(null);
  // Guards Undo against double-taps, like SAVE on Log stool.
  const undoingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getStool(db, id)
      .then((row) => {
        if (!cancelled) setEntry(row);
      })
      .catch(() => {
        // The entry IS saved; only the message is missing. Say "Saved." anyway.
      });
    return () => {
      cancelled = true;
    };
  }, [db, id]);

  /** CONTINUE: close the modal and go back to the tabs. The entry stays. */
  function done() {
    router.back();
  }

  /** Undo: soft-delete the entry, then reopen Log stool with the same choices. */
  async function undo() {
    if (undoingRef.current) return;
    undoingRef.current = true;
    setError(null);
    try {
      await softDeleteStool(db, id); // sets deleted_at; the row is kept
      router.replace({ pathname: '/log-stool', params: { undoneId: id } });
    } catch {
      undoingRef.current = false;
      setError("Couldn't undo. Please try again.");
    }
  }

  const redFlag = entry ? hasRedFlag(entry.symptoms) : false;
  const copy = entry ? savedCopy(entry, redFlag) : { heading: 'Saved.', message: '' };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Calm Gus after a red flag: cheering next to a GP card would feel wrong. */}
        <Mascot
          mood={redFlag ? 'happy' : 'cheering'}
          size={160}
          accessibilityLabel={redFlag ? 'Gus the bean' : 'Gus the bean, cheering'}
        />
        <View style={styles.words}>
          <AppText weight="black" color="oliveShadow" style={styles.heading} accessibilityRole="header">
            {copy.heading}
          </AppText>
          {copy.message ? (
            <AppText weight="extraBold" color="muted" style={styles.message}>
              {copy.message}
            </AppText>
          ) : null}
        </View>
        {redFlag ? <GpCard /> : null}
      </ScrollView>

      {/* Pinned footer: one solid primary (CONTINUE), Undo as a quiet link. */}
      <View style={styles.footer}>
        {error ? (
          <AppText color="brickText" accessibilityLiveRegion="polite" style={styles.center}>
            {error}
          </AppText>
        ) : null}
        <ChunkyButton label="CONTINUE" size="lg" onPress={done} />
        <Pressable
          onPress={undo}
          accessibilityRole="button"
          accessibilityLabel="Logged by mistake? Undo"
          style={styles.undo}>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" stroke={colors.muted} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
          <AppText weight="extraBold" color="muted" style={styles.undoText}>
            Logged by mistake? Undo
          </AppText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg },
  words: { alignItems: 'center', gap: spacing.xs },
  heading: { fontSize: 32, textAlign: 'center' },
  message: { fontSize: 17, textAlign: 'center' },
  footer: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.xs },
  undo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, minHeight: touchTarget },
  undoText: { fontSize: 15 },
  center: { textAlign: 'center' },
});
