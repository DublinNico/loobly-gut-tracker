// =============================================================================
// app/check-in.tsx: the daily mood check-in modal (Stage 7b, FR-04 #8)
// -----------------------------------------------------------------------------
// Layout (Loobly Wireframes, CheckIn artboard):
//   top     X (close, saves nothing)
//   middle  "How are you feeling?" (5 faces) · Stress level (1-5) ·
//           Sleep last night (− / +) · Moved today?                  <- scrolls
//   footer  error (if any) · DONE · Delete this check-in (existing)  <- pinned
//
// Only the mood is needed; the rest can be left out (saved as "not answered").
//
// One check-in per day (Scenario 2). How the screen opens:
//   no params       (Mood tile) today's check-in if there is one,
//                   with its answers filled in; otherwise an empty form.
//   editId=<id>     Edit on Today or in History: that check-in.
//   day=<YYYY-MM-DD>  "+ Add to this day" in History: that day's check-in,
//                   or a new one for it (saved at midday: no time is asked).
//   undoneId=<id>   Undo on Saved: a new form with the undone answers.
//
// DONE on a NEW check-in opens Saved (with Undo). DONE on an existing one goes
// straight back: Undo there would remove the whole day's check-in, not just
// the change. If midnight passes while it's open, an existing check-in is
// still the one that changes, and a new one belongs to the day of the tap.
//
// "Delete this check-in" is here as well as in the day's log, because the Mood tile
// reopens the saved check-in: people look for it here. It asks first, then
// hides the entry (soft delete) and goes back.
//
// The form shows only once we know what's saved, so answers never jump in over
// the user's taps. Local reads take a few ms. No spinner.
// =============================================================================

import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { ChunkyButton } from '@/components/ChunkyButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { MoodOption, StressOption } from '@/components/MoodOption';
import { SleepStepper } from '@/components/SleepStepper';
import { getCheckIn, getCheckInForDay, getLiveCheckIn, saveCheckIn, softDeleteCheckIn, updateCheckIn } from '@/db/db';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import {
  checkInFormOf,
  EMPTY_CHECK_IN,
  MOODS,
  MOVEMENTS,
  sameCheckInForm,
  STRESS_HIGH,
  STRESS_LEVELS,
  STRESS_LOW,
  toNewCheckIn,
  type CheckInForm,
} from '@/lib/checkIn';
import { dayParam, MIDDAY, momentOn } from '@/lib/backdate';
import { dayLabel } from '@/lib/calendar';
import { localDay } from '@/lib/localDay';
import { oneParam } from '@/lib/params';
import { leaveDecision } from '@/lib/stool';
import { dayRange, dayRangeFor } from '@/lib/today';
import { colors, spacing, touchTarget } from '@/theme';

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
  // before DONE, the check-in still belongs to the day that was picked.
  const day = dayParam(oneParam(params.day), dayRange(new Date()).day);
  return <CheckInContent key={`${editId ?? ''}|${undoneId ?? ''}|${day ?? ''}`} editId={editId} undoneId={undoneId} day={day} />;
}

/** The check-in screen itself, for one entry (or a new one). */
function CheckInContent({ editId, undoneId, day }: { editId: string | null; undoneId: string | null; day: string | null }) {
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

  /** DONE: one save at a time. New -> Saved; existing -> back where you were. */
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
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Close without saving"
          hitSlop={spacing.sm}
          style={styles.close}>
          <Svg width={24} height={24} viewBox="0 0 24 24">
            <Path d="M6 6l12 12M18 6L6 18" stroke={colors.muted} strokeWidth={3} strokeLinecap="round" />
          </Svg>
        </Pressable>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <AppText weight="black" variant="title" accessibilityRole="header">
            {target.status === 'existing' ? 'Change your check-in' : pastDay ? 'How were you feeling?' : 'How are you feeling?'}
          </AppText>
          {pastDay ? <AppText weight="extraBold">{pastDay}</AppText> : null}
          {ready ? <AppText color="muted">Only your mood is needed. The rest is optional.</AppText> : null}
        </View>
        {target.status === 'missing' ? (
          <AppText color="brickText">This check-in was deleted, so it can&apos;t be changed.</AppText>
        ) : null}
        {target.status === 'failed' ? (
          <View style={styles.group}>
            <AppText color="brickText">Couldn&apos;t load your check-in.</AppText>
            <ChunkyButton label="Try again" variant="outline" onPress={tryAgain} />
          </View>
        ) : null}

        {ready ? (
          <>
            <View accessibilityRole="radiogroup" accessibilityLabel="Mood" style={[styles.row, styles.wrap]}>
              {MOODS.map((m) => (
                <MoodOption key={m} mood={m} selected={form.mood === m} onSelect={(mood) => change({ mood })} />
              ))}
            </View>

            <View style={styles.group}>
              <AppText weight="black" accessibilityRole="header">
                Stress level
              </AppText>
              <View accessibilityRole="radiogroup" accessibilityLabel="Stress level" style={styles.row}>
                {STRESS_LEVELS.map((s) => (
                  <StressOption
                    key={s}
                    stress={s}
                    selected={form.stress === s}
                    onChange={(stress) => change({ stress })}
                  />
                ))}
              </View>
              <View style={styles.ends}>
                <AppText variant="small" color="muted">
                  {STRESS_LOW}
                </AppText>
                <AppText variant="small" color="muted">
                  {STRESS_HIGH}
                </AppText>
              </View>
            </View>

            <View style={styles.group}>
              <AppText weight="black" accessibilityRole="header">
                {pastDay ? 'Sleep the night before' : 'Sleep last night'}
              </AppText>
              <SleepStepper hours={form.sleepHours} onChange={(sleepHours) => change({ sleepHours })} />
            </View>

            <View style={styles.group}>
              <AppText weight="black" accessibilityRole="header">
                {pastDay ? 'Moved that day?' : 'Moved today?'}
              </AppText>
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel={pastDay ? 'Moved that day' : 'Moved today'}
                style={[styles.row, styles.wrap]}>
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
            </View>
          </>
        ) : null}
      </ScrollView>

      {/* Pinned footer: always on screen. */}
      <View style={styles.footer}>
        {error ? (
          <AppText color="brickText" accessibilityLiveRegion="polite" style={styles.center}>
            {error}
          </AppText>
        ) : null}
        <ChunkyButton
          label="DONE"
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
        {/* A quiet link, so DONE stays the one solid button. */}
        {target.status === 'existing' ? (
          <Pressable
            onPress={() => setConfirmDelete(true)}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel="Delete this check-in"
            style={styles.delete}>
            <AppText weight="extraBold" color="muted">
              Delete this check-in
            </AppText>
          </Pressable>
        ) : null}
      </View>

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
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.sm, paddingTop: spacing.sm },
  close: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.lg },
  heading: { gap: spacing.xs },
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  wrap: { flexWrap: 'wrap' },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderTopWidth: 2,
    borderTopColor: colors.track,
    backgroundColor: colors.bg,
  },
  delete: { minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
