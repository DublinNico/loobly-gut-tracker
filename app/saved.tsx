// =============================================================================
// app/saved.tsx: the Saved screen, shown after every new log or check-in
// -----------------------------------------------------------------------------
// Layout (docs/REDESIGN.md, Saved):
//   Gus behind a hill (cheering, or calm after a red flag) · heading · his message
//   GP card (blood or black stool, FR-17; trouble swallowing or vomiting
//   with heartburn, FR-03 Scenario 3), or the 112/999 card for chest pain
//   days in a row, this week and the XP (Stage 8, FR-13), then any badge this
//   entry earned (Stage 10, FR-21), never beside a GP card
//   pinned: Continue + "Logged by mistake? Undo"
//
// Route params:
//   id=<the entry just saved>. With no usable id, or an id that isn't a live
//     entry (unknown, or already undone), there's nothing to show or undo, so
//     the screen sends you back to the tabs (review fix B, PR #42 review).
//   redFlag=1  Log stool sets this when Blood or Black was ticked (and Log
//     heartburn for its own, saying which cards), so the card shows
//     even if reading the entry back fails (PR #42 review).
//   kind=meal | reflux | checkin  The other log screens set this; without it the
//     entry is a stool. Undo then reopens that log screen.
//   day, time  Set for an entry added to a past day (Stage 9b), so Undo reopens
//     the form for that same day and time.
// =============================================================================

import { Redirect, router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { hillGusSize, HillTop } from '@/components/ColourTop';
import { Confetti } from '@/components/Confetti';
import { GpCard } from '@/components/GpCard';
import { LogFooter } from '@/components/LogScreenParts';
import { Mascot } from '@/components/Mascot';
import { NewBadgeCard } from '@/components/NewBadgeCard';
import { PillButton } from '@/components/PillButton';
import { TextLink } from '@/components/TextLink';
import { WeekCircles } from '@/components/WeekCircles';
import {
  getLiveCheckIn,
  getLiveMeal,
  getLiveReflux,
  getLiveStool,
  softDeleteCheckIn,
  softDeleteMeal,
  softDeleteReflux,
  softDeleteStool,
} from '@/db/db';
import type { SavedCheckIn, SavedMeal, SavedReflux, SavedStool } from '@/db/queries';
import { useBadges } from '@/hooks/useBadges';
import { useLanguage } from '@/hooks/useLanguage';
import { useProgress } from '@/hooks/useProgress';
import { checkInSavedCopy, cheersFor } from '@/lib/checkIn';
import type { TextKey } from '@/lib/i18n/translate';
import { mealSavedCopy } from '@/lib/meal';
import { oneParam } from '@/lib/params';
import { notesOfFlag, refluxNotes, refluxSavedCopy } from '@/lib/reflux';
import { hasRedFlag, savedCopy } from '@/lib/stool';
import { dayRange } from '@/lib/today';
import { XP_PER_LOG } from '@/lib/xp';
import { makeStyles } from '@/hooks/useTheme';
import { screenEdge, spacing } from '@/theme';

/** Gus's size: a share of the screen's width, up to this. */
const GUS_MAX = 340;
const GUS_SHARE = 0.825;
const GUS_CALM = 200;
/** What the words, the week and the buttons need under him. */
const REST = 440;
/** Confetti's own reach is 110 to each side; this takes it almost to the screen's edges. */
const CONFETTI_REACH = 125;

export default function SavedScreen() {
  const params = useLocalSearchParams<Record<'id' | 'redFlag' | 'kind' | 'day' | 'time', string | string[] | undefined>>();
  const id = oneParam(params.id);
  // No usable id (e.g. /saved opened directly on web): go to the tabs.
  // Redirect is a component that navigates as soon as it renders.
  if (!id) return <Redirect href="/" />;
  const kindParam = oneParam(params.kind);
  const kind: EntryKind = kindParam === 'meal' || kindParam === 'reflux' || kindParam === 'checkin' ? kindParam : 'stool';
  return (
    <SavedContent
      id={id}
      kind={kind}
      flagFromLog={oneParam(params.redFlag)}
      day={oneParam(params.day)}
      time={oneParam(params.time)}
    />
  );
}

/**
 * Reading the entry back has four outcomes, kept apart on purpose: "failed"
 * means we DON'T KNOW the symptoms, which is not the same as "no red flag".
 * (A union type: `load.entry` only exists when status is 'loaded'.)
 */
type EntryKind = 'stool' | 'meal' | 'reflux' | 'checkin';

/** Where Undo sends you back to, per kind. */
const LOG_SCREEN = {
  stool: '/log-stool',
  meal: '/log-meal',
  reflux: '/log-reflux',
  checkin: '/check-in',
} as const satisfies Record<EntryKind, string>;

/** How Undo hides an entry, per kind (soft delete). */
const SOFT_DELETE = {
  stool: softDeleteStool,
  meal: softDeleteMeal,
  reflux: softDeleteReflux,
  checkin: softDeleteCheckIn,
} as const satisfies Record<EntryKind, unknown>;

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; entry: SavedStool }
  | { status: 'loadedMeal'; meal: SavedMeal }
  | { status: 'loadedReflux'; reflux: SavedReflux }
  | { status: 'loadedCheckIn'; checkIn: SavedCheckIn }
  | { status: 'missing' } // unknown id, or already undone
  | { status: 'failed' };

type SavedContentProps = {
  id: string;
  kind: EntryKind;
  /** '1' after Blood or Black; heartburn says which cards (lib/reflux.ts RefluxFlag). */
  flagFromLog: string | null;
  /** Set when the entry was added to a past day; Undo hands them back. */
  day: string | null;
  time: string | null;
};

/** The Saved screen itself, only rendered with a real id. */
function SavedContent({ id, kind, flagFromLog, day, time }: SavedContentProps) {
  const { t } = useLanguage();
  const styles = useStyles();
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const db = useSQLiteContext();

  // The streak, with this entry already in it (it was saved before Saved opened).
  const { streak, days, settled: streakSettled, load: loadProgress } = useProgress(db);
  // The badges this entry earned. A failed read just means no badge line here.
  const { fresh: earnedBadges, load: loadBadges } = useBadges(db, id);
  useEffect(() => {
    loadProgress();
    loadBadges();
  }, [loadProgress, loadBadges]);

  // The entry, read back from the database (the database is the truth).
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  // Guards Undo against double-taps, like Save on Log stool. The ref blocks a
  // second tap in the same frame; the state disables Continue on screen.
  const undoingRef = useRef(false);
  const [undoing, setUndoing] = useState(false);
  // True once Undo has finished and is handing over to the Log stool form.
  const [handedOff, setHandedOff] = useState(false);
  const [error, setError] = useState<TextKey | null>(null);

  // While Undo is saving, Android Back is ignored too (Continue is already
  // disabled). Leaving mid-way would hide a failure's error and retry on a
  // closed screen, or let the late hand-over jump from somewhere else.
  const disablePrevention = usePreventRemove(undoing && !handedOff, () => {
    // Ignore the attempt: Undo finishes in a moment either way.
  });

  useEffect(() => {
    let cancelled = false;
    const read: Promise<LoadState> =
      kind === 'meal'
        ? getLiveMeal(db, id).then((meal) => (meal ? { status: 'loadedMeal', meal } : { status: 'missing' }))
        : kind === 'reflux'
          ? getLiveReflux(db, id).then((reflux) => (reflux ? { status: 'loadedReflux', reflux } : { status: 'missing' }))
          : kind === 'checkin'
            ? getLiveCheckIn(db, id).then((checkIn) =>
                checkIn ? { status: 'loadedCheckIn', checkIn } : { status: 'missing' },
              )
            : getLiveStool(db, id).then((entry) => (entry ? { status: 'loaded', entry } : { status: 'missing' }));
    read
      .then((state) => {
        if (!cancelled) setLoad(state);
      })
      .catch(() => {
        // The entry IS saved; only the message is missing. Say "Saved." anyway,
        // and keep the GP card if Log stool said there was a red flag.
        if (!cancelled) setLoad({ status: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [db, id, kind]);

  /** Continue: close the modal and go back to the tabs. The entry stays. */
  function done() {
    // Undo has already started hiding the entry: leaving now would tell the
    // user it's kept when it isn't. Continue and Undo can't both happen.
    if (undoingRef.current) return;
    router.back();
  }

  /** Undo: soft-delete the entry, then reopen its log screen with the same choices. */
  async function undo() {
    if (undoingRef.current) return;
    undoingRef.current = true;
    setUndoing(true);
    setError(null);
    try {
      // Sets deleted_at; the row is kept.
      await SOFT_DELETE[kind](db, id);
      // Let this screen go now, so the hand-over to the form isn't blocked.
      setHandedOff(true);
      disablePrevention();
      router.replace({ pathname: LOG_SCREEN[kind], params: { undoneId: id, ...(day ? { day } : {}), ...(time ? { time } : {}) } });
    } catch {
      undoingRef.current = false;
      setUndoing(false);
      setError('saved.undoFailed');
    }
  }

  const entry = load.status === 'loaded' ? load.entry : null;
  const meal = load.status === 'loadedMeal' ? load.meal : null;
  const reflux = load.status === 'loadedReflux' ? load.reflux : null;
  const checkIn = load.status === 'loadedCheckIn' ? load.checkIn : null;
  // The card shows if EITHER source says red flag, so a failed read can't hide it.
  // Heartburn: which cards (chest pain, GP). Read back, the entry itself says so.
  const refluxCards = reflux && reflux.severity > 0 ? refluxNotes(reflux.tags) : kind === 'reflux' ? notesOfFlag(flagFromLog) : [];
  const redFlag =
    kind === 'reflux' ? refluxCards.length > 0 : flagFromLog === '1' || (entry !== null && hasRedFlag(entry.symptoms));
  const copy = meal
    ? mealSavedCopy(t, meal.mealType)
    : reflux
      ? refluxSavedCopy(t, reflux.severity, redFlag)
      : checkIn
        ? checkInSavedCopy(t, checkIn.mood, day !== null && day !== dayRange(new Date()).day)
        : entry
          ? savedCopy(t, entry, redFlag)
          : { heading: t(redFlag ? 'saved.logged' : 'saved.saved'), message: '' };
  // Gus only cheers when we KNOW there's no red flag (entry read, none ticked),
  // and never for a heartburn episode: only for "No heartburn".
  // After a check-in he cheers for Okay or better, and stays calm on a bad day.
  const cheer =
    (entry !== null ||
      meal !== null ||
      (reflux !== null && reflux.severity === 0) ||
      (checkIn !== null && cheersFor(checkIn.mood))) &&
    !redFlag;
  // The week and XP only when we KNOW there's no red flag: a reward beside a health
  // warning would feel wrong. A heartburn episode still earns its XP.
  const showRewards = (entry ?? meal ?? reflux ?? checkIn) !== null && !redFlag && streakSettled;
  // The cheer's success buzz, once (docs/animations.md 5). Also with Reduce
  // Motion: haptics have their own setting. Never with a red flag.
  useEffect(() => {
    if (cheer) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [cheer]);

  // Not a live entry (unknown id, or undone already): nothing to show or undo.
  // (After the hooks above: React needs the same hooks on every render.)
  if (load.status === 'missing') return <Redirect href="/" />;

  // Beside a GP card Gus is smaller, so the card shows without scrolling.
  const gusSize = hillGusSize({ windowHeight: height, rest: REST + top + bottom, max: redFlag ? GUS_CALM : Math.min(GUS_MAX, width * GUS_SHARE) });

  return (
    <SafeAreaView style={[styles.safe, styles.topColour]} edges={['top']}>
      <ScrollView testID="saved-content" style={styles.safe}>
        {/* Cheering: Gus jumps once (crouch, jump, squash, arms swing, sprout
            settles) with a confetti burst from behind him. Short, and nothing
            waits for it: Continue and Undo work straight away. Still with
            Reduce Motion (Mascot and Confetti check it).
            Calm Gus after a red flag (or while we don't know yet): cheering
            next to a GP card would feel wrong. */}
        <HillTop
          color="topSaved"
          gusSize={gusSize}
          style={styles.top}
          gus={
            <View style={styles.gus}>
              {cheer ? <Confetti playKey={1} spread={width / 2 / CONFETTI_REACH} /> : null}
              <Mascot
                mood={cheer ? 'cheering' : 'happy'}
                size={gusSize}
                animation={cheer ? 'cheer' : 'none'}
                playKey={cheer ? 1 : 0}
                accessibilityLabel={t(cheer ? 'saved.gusCheering' : 'saved.gus')}
              />
            </View>
          }>
          {null}
        </HillTop>
        <View style={styles.content}>
          <View style={styles.words}>
            <AppText weight="black" variant="headline" style={styles.center} accessibilityRole="header">
              {copy.heading}
            </AppText>
            {copy.message ? <AppText style={styles.center}>{copy.message}</AppText> : null}
          </View>
          {showRewards ? <WeekCircles streak={streak} days={days} today={dayRange(new Date()).day} xpEarned={XP_PER_LOG} /> : null}
          {showRewards && earnedBadges.length > 0 ? <NewBadgeCard badges={earnedBadges} /> : null}
          {kind === 'reflux' ? refluxCards.map((note) => <GpCard key={note} note={note} />) : redFlag ? <GpCard /> : null}
        </View>
      </ScrollView>

      {/* Pinned: one main button, with Undo as a quiet link under it. */}
      <SafeAreaView style={styles.footer} edges={['bottom']}>
        <LogFooter error={error}>
          <PillButton label={t('saved.continue')} size="lg" onPress={done} disabled={undoing} />
          <TextLink lead={t('saved.mistake')} label={t('saved.undo')} onPress={undo} />
        </LogFooter>
      </SafeAreaView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  topColour: { backgroundColor: colors.topSaved },
  top: { paddingTop: spacing.xl + spacing.lg },
  gus: { alignItems: 'center', justifyContent: 'center' },
  content: { backgroundColor: colors.page, alignItems: 'center', paddingHorizontal: screenEdge, paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.lg },
  words: { alignItems: 'center', gap: spacing.xs },
  footer: { backgroundColor: colors.page },
  center: { textAlign: 'center' },
}));
