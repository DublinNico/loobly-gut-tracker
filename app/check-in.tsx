// =============================================================================
// app/check-in.tsx: the daily mood check-in modal (Stage 7b, FR-04 #8)
// -----------------------------------------------------------------------------
// Layout (docs/REDESIGN.md, Check-in):
//   top     "How are you feeling?" + X (close, saves nothing)       <- pinned
//   sky     Gus with the picked mood on his face, its word, 5 faces  <- scrolls
//   middle  Stress (1-5) · Sleep last night (− / +) · Moved today?   <- scrolls
//   footer  error (if any) · Done · Delete this check-in (existing)  <- pinned
//
// Only the mood is needed; the rest can be left out (saved as "not answered").
//
// One check-in per day (Scenario 2). How the screen opens:
//   no params       (Mood circle) today's check-in if there is one,
//                   with its answers filled in; otherwise an empty form.
//   editId=<id>     Edit on Today or in History: that check-in.
//   day=<YYYY-MM-DD>  "+ Add to this day" in History: that day's check-in,
//                   or a new one for it (saved at midday: no time is asked).
//   undoneId=<id>   Undo on Saved: a new form with the undone answers.
//
// Done on a NEW check-in opens Saved (with Undo). Done on an existing one goes
// straight back: Undo there would remove the whole day's check-in, not just
// the change. If midnight passes while it's open, an existing check-in is
// still the one that changes, and a new one belongs to the day of the tap.
//
// "Delete this check-in" is here as well as in the day's log, because the Mood circle
// reopens the saved check-in: people look for it here. It asks first, then
// hides the entry (soft delete) and goes back.
//
// The form shows only once we know what's saved, so answers never jump in over
// the user's taps. Local reads take a few ms. No spinner.
// =============================================================================

import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { ColourTop } from '@/components/ColourTop';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { LoadError } from '@/components/DayLog';
import { LogBody, LogFooter, LogHeader, Picked, Section, useLogPictureHeight } from '@/components/LogScreenParts';
import { ASPECT, Mascot, type MascotMood } from '@/components/Mascot';
import { PictureRow } from '@/components/PictureTile';
import { PillButton } from '@/components/PillButton';
import { MoodOption, StressOption } from '@/components/MoodOption';
import { ClearSleep, SleepStepper } from '@/components/SleepStepper';
import { TextLink } from '@/components/TextLink';
import { getCheckIn, getCheckInForDay, getLiveCheckIn, saveCheckIn, softDeleteCheckIn, updateCheckIn } from '@/db/db';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import {
  checkInFormOf,
  EMPTY_CHECK_IN,
  MOOD_LABEL,
  MOODS,
  MOVEMENTS,
  sameCheckInForm,
  STRESS_LABEL,
  STRESS_LEVELS,
  toNewCheckIn,
  type CheckInForm,
  type Mood,
} from '@/lib/checkIn';
import { dayParam, MIDDAY, momentOn } from '@/lib/backdate';
import { dayLabel } from '@/lib/calendar';
import { localDay } from '@/lib/localDay';
import { oneParam } from '@/lib/params';
import { leaveDecision } from '@/lib/stool';
import { dayRange, dayRangeFor } from '@/lib/today';
import { useTheme } from '@/hooks/useTheme';
import { spacing } from '@/theme';

/** Gus's height at most, and what the rest of the screen needs. */
const PICTURE = { max: 190, rest: 590 };
const WIDEST_MOOD = 44; // "Awful" under its tile, at the normal font size: with large text the faces wrap
/** Gus's face for each mood. */
const GUS_FACE: Record<Mood, MascotMood> = { 1: 'sad', 2: 'meh', 3: 'okay', 4: 'happy', 5: 'cheering' };

export const DAY_NOT_STARTED = "That day hasn't started yet on this phone. Please check the phone's date and time.";

/**
 * What the screen is working on. `start` = the answers it opened with, to tell
 * whether anything changed. missing = deleted meanwhile; failed = the read
 * went wrong (Try again). pastDay = its day in words if that isn't today
 * (opened from History), so the questions don't ask about "today".
 */
type Target =
  | { status: 'loading' }
  | { status: 'new'; start: CheckInForm; prefilled: boolean; pastDay: string | null }
  | { status: 'existing'; id: string; start: CheckInForm; pastDay: string | null }
  | { status: 'missing' }
  | { status: 'failed' };

/**
 * Reads what the screen was opened for. Only one check-in screen can be open
 * (app/_layout.tsx), so a fast Edit-then-Mood tap reuses it with other params.
 * The `key` then starts a fresh CheckInContent (loading, no form), so no tap
 * can land on the old answers just before they're replaced.
 */
export default function CheckInScreen() {
  const params = useLocalSearchParams<Record<'undoneId' | 'editId' | 'day' | 'time', string | string[] | undefined>>();
  const undoneId = oneParam(params.undoneId);
  const editId = oneParam(params.editId);
  // "+ Add to this day" in History. Kept even when it's today: if midnight passes
  // before Done, the check-in still belongs to the day that was picked.
  const day = dayParam(oneParam(params.day), dayRange(new Date()).day);
  return <CheckInContent key={`${editId ?? ''}|${undoneId ?? ''}|${day ?? ''}`} editId={editId} undoneId={undoneId} day={day} />;
}

/** The check-in screen itself, for one entry (or a new one). */
function CheckInContent({ editId, undoneId, day }: { editId: string | null; undoneId: string | null; day: string | null }) {
  const pictureHeight = useLogPictureHeight(PICTURE);
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const [target, setTarget] = useState<Target>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0); // + 1 = Try again
  const [form, setForm] = useState<CheckInForm>(EMPTY_CHECK_IN);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false); // "Delete this check-in?" is open
  const savingRef = useRef(false); // instant double-tap guard
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const reduceMotion = useReduceMotion();

  // Find out what we're working on, then show the form.
  useEffect(() => {
    let cancelled = false;
    async function read(): Promise<Target> {
      const now = dayRange(new Date());
      // The day in words, or null for today.
      const inWords = (d: string) => (d === now.day ? null : dayLabel(d, now.day));
      const pastDay = day ? inWords(day) : null;
      if (editId) {
        const entry = await getLiveCheckIn(db, editId);
        if (!entry) return { status: 'missing' };
        return {
          status: 'existing',
          id: entry.id,
          start: checkInFormOf(entry),
          pastDay: inWords(localDay(entry.loggedAt, entry.offsetMin)),
        };
      }
      if (undoneId) {
        const entry = await getCheckIn(db, undoneId);
        // Only an UNDONE entry is copied, never a live one.
        if (entry?.deleted) return { status: 'new', start: checkInFormOf(entry), prefilled: true, pastDay };
      }
      const found = await getCheckInForDay(db, day ? dayRangeFor(day) : now);
      return found
        ? { status: 'existing', id: found.id, start: checkInFormOf(found), pastDay }
        : { status: 'new', start: EMPTY_CHECK_IN, prefilled: false, pastDay };
    }
    read()
      .then((found) => {
        if (cancelled) return;
        if (found.status === 'new' || found.status === 'existing') setForm(found.start);
        setTarget(found);
      })
      .catch(() => {
        if (!cancelled) setTarget({ status: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [db, editId, undoneId, day, attempt]);

  // ---- "Discard this log?" guard (same rules as the other log screens) ----
  const [pendingLeave, setPendingLeave] = useState<{ repeat: () => void } | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [saved, setSaved] = useState(false);
  const ready = target.status === 'new' || target.status === 'existing';
  const decision = leaveDecision({
    unsavedChoices: ready && !sameCheckInForm(form, target.start),
    prefilled: target.status === 'new' && target.prefilled,
    saving,
    saved,
    discarding,
  });
  const disablePrevention = usePreventRemove(decision !== 'leave', ({ repeat }) => {
    if (decision === 'wait' || savingRef.current) return; // saving: ignore
    setPendingLeave({ repeat });
  });

  function discard() {
    const leave = pendingLeave;
    setPendingLeave(null);
    setDiscarding(true);
    leave?.repeat();
  }

  function tryAgain() {
    setTarget({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  const change = (part: Partial<CheckInForm>) => setForm((f) => ({ ...f, ...part }));

  /** Done: one save at a time. New -> Saved; existing -> back where you were. */
  async function save() {
    const now = new Date();
    // Midday for a picked day that's over (decided now: midnight may have passed).
    const today = dayRange(now).day;
    const checkIn = toNewCheckIn(form, day !== null && day < today ? momentOn(day, MIDDAY) : now);
    if (!checkIn || !ready || savingRef.current) return;
    // The phone's clock went back while this was open (e.g. a new time zone), so
    // the picked day hasn't started: never save an entry in the future.
    if (target.status === 'new' && day !== null && day > today) {
      setError(DAY_NOT_STARTED);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      let createdId: string | null = null;
      if (target.status === 'existing') {
        if (!(await updateCheckIn(db, target.id, checkIn))) {
          // Deleted meanwhile: trying again can't help.
          savingRef.current = false;
          setSaving(false);
          setTarget({ status: 'missing' });
          return;
        }
      } else {
        const result = await saveCheckIn(db, checkIn);
        if (result.created) createdId = result.id;
      }
      setSaved(true);
      disablePrevention();
      if (createdId) router.replace({ pathname: '/saved', params: { id: createdId, kind: 'checkin', ...(day ? { day } : {}) } });
      else router.back();
    } catch {
      savingRef.current = false;
      setSaving(false);
      setError("Couldn't save. Please try again.");
    }
  }

  /** Delete (after the question): soft delete, then back. Never together with a save. */
  async function deleteCheckIn() {
    setConfirmDelete(false);
    if (target.status !== 'existing' || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await softDeleteCheckIn(db, target.id);
      setSaved(true); // nothing left to discard, so leaving doesn't ask
      disablePrevention();
      router.back();
    } catch {
      savingRef.current = false;
      setSaving(false);
      setError("Couldn't delete. Please try again.");
    }
  }

  const pastDay = target.status === 'existing' || target.status === 'new' ? target.pastDay : null;
  const canSave = ready && form.mood !== null && !saving;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.page }]} edges={['bottom']}>
      <LogHeader
        color="topCheckIn"
        title={target.status === 'existing' ? 'Change your check-in' : pastDay ? 'How were you feeling?' : 'How are you feeling?'}
        onClose={() => router.back()}
      />

      <ScrollView ref={scrollRef}>
        {/* Gus wears the picked mood; its word shows large under him. */}
        {ready ? (
          <ColourTop color="topCheckIn">
            <Picked
              height={pictureHeight}
              title={form.mood === null ? 'Pick a face' : MOOD_LABEL[form.mood]}
              message={pastDay ?? undefined}>
              <Mascot mood={form.mood === null ? 'thinking' : GUS_FACE[form.mood]} size={pictureHeight / ASPECT} />
            </Picked>
            <PictureRow label="Mood" count={MOODS.length} wordWidth={WIDEST_MOOD}>
              {(width) =>
                MOODS.map((m) => (
                  <MoodOption key={m} mood={m} width={width} selected={form.mood === m} onSelect={(mood) => change({ mood })} />
                ))
              }
            </PictureRow>
          </ColourTop>
        ) : null}

        <LogBody>
          {ready ? <AppText color="muted">Only your mood is needed. The rest is optional.</AppText> : null}
          {target.status === 'missing' ? (
            <AppText color="brickText">This check-in was deleted, so it can&apos;t be changed.</AppText>
          ) : null}
          {target.status === 'failed' ? <LoadError text="Couldn't load your check-in." onRetry={tryAgain} /> : null}

          {ready ? (
            <>
              <Section
                title="Stress"
                aside={form.stress === null ? null : <AppText color="muted">{STRESS_LABEL[form.stress]}</AppText>}>
                <View accessibilityRole="radiogroup" accessibilityLabel="Stress" style={styles.stress}>
                  {STRESS_LEVELS.map((s) => (
                    <StressOption key={s} stress={s} picked={form.stress} onChange={(stress) => change({ stress })} />
                  ))}
                </View>
              </Section>

              {/* The heading and the − + share a line, or wrap if they don't fit. */}
              <View style={styles.sleep}>
                <View>
                  <AppText weight="black" variant="heading" accessibilityRole="header">
                    {pastDay ? 'Sleep the night before' : 'Sleep last night'}
                  </AppText>
                  {form.sleepHours === null ? null : <ClearSleep onPress={() => change({ sleepHours: null })} />}
                </View>
                <SleepStepper hours={form.sleepHours} onChange={(sleepHours) => change({ sleepHours })} />
              </View>

              <Section title={pastDay ? 'Moved that day?' : 'Moved today?'}>
                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel={pastDay ? 'Moved that day' : 'Moved today'}
                  style={styles.chips}>
                  {MOVEMENTS.map(({ key, label }) => (
                    <Chip
                      key={key}
                      label={label}
                      role="radio"
                      selected={form.movement === key}
                      onToggle={(on) => change({ movement: on ? key : null })}
                    />
                  ))}
                </View>
              </Section>
            </>
          ) : null}
        </LogBody>
      </ScrollView>

      {/* Pinned footer: always on screen. */}
      <LogFooter error={error}>
        <PillButton
          label="Done"
          size="lg"
          onPress={save}
          disabled={!canSave}
          // Greyed out for want of a mood: a tap scrolls back up to the faces.
          onPressDisabled={
            ready && form.mood === null && !saving
              ? () => scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion })
              : undefined
          }
          accessibilityLabel={ready && form.mood === null ? 'Done, pick how you feel first' : 'Done'}
        />
        {target.status === 'existing' ? (
          <TextLink label="Delete this check-in" onPress={() => setConfirmDelete(true)} disabled={saving} />
        ) : null}
      </LogFooter>

      <ConfirmDialog
        visible={pendingLeave !== null}
        title="Discard this log?"
        message="You haven't saved these choices yet. If you leave now, they'll be lost."
        cancelLabel="Keep editing"
        confirmLabel="Discard"
        onCancel={() => setPendingLeave(null)}
        onConfirm={discard}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title="Delete this check-in?"
        message="It will be removed from your log and from your insights."
        cancelLabel="Keep it"
        confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={deleteCheckIn}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  stress: { flexDirection: 'row', gap: spacing.xs },
  sleep: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
