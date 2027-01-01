// =============================================================================
// app/log-stool.tsx: the Log stool modal (FR-01 #5)
// -----------------------------------------------------------------------------
// Layout (Loobly Wireframes, LogStool artboard):
//   top     X (close, saves nothing) + "What did it look like?"
//   middle  7 Bristol rows + symptom chips  <- scrolls
//   footer  TRIED, NOTHING PASSED | SAVE    <- pinned, always visible
// The footer sits OUTSIDE the ScrollView, so SAVE is reachable without
// scrolling on every phone size (CLAUDE.md: a log takes under 10 seconds).
//
// Route params:
//   undoneId=<id>  Opened by Undo on the Saved screen: pre-fill the form with
//                  that (already soft-deleted) entry, so a mistake is quick to fix.
//   day=<YYYY-MM-DD>  "+ Add to this day" in History: a new log for that day,
//                  once its time is chosen (hooks/useEntryTime.ts). Undo on
//                  Saved also sends time=<HH:MM>.
//   editId=<id>    Opened by Edit on Today or in History: load that LIVE
//                  entry, and SAVE updates it (same time) and goes back to
//                  that screen, without the Saved screen.
//
// Leaving with unsaved choices (X, Android Back, closing the tab on web)
// asks "Discard this log?" first. An untouched form closes straight away.
// =============================================================================

import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { BristolOption } from '@/components/BristolOption';
import { Chip } from '@/components/Chip';
import { ChunkyButton } from '@/components/ChunkyButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { GpCard } from '@/components/GpCard';
import { TimeField } from '@/components/TimeField';
import { getLiveStool, getStool, insertStool, updateStool } from '@/db/db';
import { BRISTOL_TYPES } from '@/lib/bristol';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useEntryTime } from '@/hooks/useEntryTime';
import { oneParam } from '@/lib/params';
import {
  EMPTY_STOOL_FORM,
  hasRedFlag,
  hasUnsavedChoices,
  leaveDecision,
  sameForm,
  SYMPTOM_LABEL,
  toNewStool,
  type StoolForm,
  type StoolSymptoms,
} from '@/lib/stool';
import { colors, spacing, touchTarget, typeScale, type Tone } from '@/theme';

/** The symptom chips, in screen order. Blood and Black use the warning tone. */
const SYMPTOM_CHIPS: readonly { key: keyof StoolSymptoms; label: string; tone: Tone }[] = [
  { key: 'urgency', label: SYMPTOM_LABEL.urgency, tone: 'berry' },
  { key: 'straining', label: SYMPTOM_LABEL.straining, tone: 'berry' },
  { key: 'pain', label: SYMPTOM_LABEL.pain, tone: 'berry' },
  { key: 'mucus', label: SYMPTOM_LABEL.mucus, tone: 'berry' },
  { key: 'blood', label: SYMPTOM_LABEL.blood, tone: 'brick' },
  { key: 'black', label: SYMPTOM_LABEL.black, tone: 'brick' },
];

export default function LogStoolScreen() {
  const db = useSQLiteContext();
  // oneParam: a missing, empty or repeated parameter becomes null (review fix B).
  const params = useLocalSearchParams<Record<'undoneId' | 'editId' | 'day' | 'time', string | string[] | undefined>>();
  const undoneId = oneParam(params.undoneId);
  const editId = oneParam(params.editId);
  const when = useEntryTime(params); // now, or a day and time (History's "+ Add to this day")
  // Edit mode: the entry as it was loaded ('loading' until then, 'missing' if
  // it was undone or never existed). SAVE stays off until it's 'ready'.
  const [edit, setEdit] = useState<{ status: 'loading' } | { status: 'ready'; original: StoolForm } | { status: 'missing' }>(
    { status: 'loading' },
  );

  // The form: which type is picked and which symptoms are ticked.
  const [form, setForm] = useState<StoolForm>(EMPTY_STOOL_FORM);
  // True while saving: disables both buttons so a double-tap can't save twice.
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A ref changes instantly (state waits for the next render), so two taps
  // in the same frame still see `true` on the second one.
  const savingRef = useRef(false);
  // A greyed SAVE (no type picked) scrolls to the Bristol types.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const typesYRef = useRef(0);
  const reduceMotion = useReduceMotion(); // Reduce Motion: jump there, don't glide
  // Has the user changed anything yet? If so, a late pre-fill must not
  // overwrite their taps (review fix C).
  const touchedRef = useRef(false);

  // ---- "Discard this log?" guard -------------------------------------------
  // The blocked "leave" action while the dialog is open, or null when it's
  // closed. Calling it finishes the leave (closes this screen).
  // (Stored as `{ repeat }`, because useState treats a bare function passed
  // to its setter as an updater and would CALL it.)
  const [pendingLeave, setPendingLeave] = useState<{ repeat: () => void } | null>(null);
  // True once the user picked Discard, so the guard switches off for good.
  const [discarding, setDiscarding] = useState(false);
  // True once an Undo pre-fill has landed. An undone "Tried, nothing passed"
  // with no symptoms pre-fills an EMPTY form, which hasUnsavedChoices() calls
  // untouched, yet leaving would still lose that entry (PR #42 review).
  const [prefilled, setPrefilled] = useState(false);
  // True once the save has finished, just before going to Saved.
  const [saved, setSaved] = useState(false);
  // What X / Back should do right now (rules and reasons in lib/stool.ts).
  // Editing: "unsaved" means changed from the loaded entry. New log: anything picked.
  const unsavedChoices = editId
    ? edit.status === 'ready' && !sameForm(form, edit.original)
    : hasUnsavedChoices(form) || when.changed;
  const decision = leaveDecision({
    unsavedChoices,
    prefilled,
    saving,
    saved,
    discarding,
  });
  // usePreventRemove blocks EVERY way of leaving this screen (X, Android Back,
  // swipe, closing the tab on web) while its first argument is true, and calls
  // our function instead. During a save ('wait') we just ignore the attempt;
  // otherwise ('ask') we show the dialog. A genuinely new, untouched form
  // isn't guarded at all, so it closes straight away.
  const disablePrevention = usePreventRemove(decision !== 'leave', ({ repeat }) => {
    // The ref is checked too: it's true from the very first tap of SAVE,
    // even before React has re-rendered with saving = true.
    if (decision === 'wait' || savingRef.current) return;
    setPendingLeave({ repeat });
  });

  /** "Keep editing": close the dialog, the form stays exactly as it was. */
  function keepEditing() {
    setPendingLeave(null);
  }

  /** "Discard": close the dialog and finish leaving. Nothing is saved. */
  function discard() {
    const leave = pendingLeave;
    setPendingLeave(null);
    setDiscarding(true); // keeps guardOn in step with the hook (no dev warning)
    leave?.repeat(); // repeat = turn the guard off + redo the blocked leave
  }

  // Undo pre-fill: load the undone entry's choices once, when opened with ?undoneId=.
  useEffect(() => {
    if (!undoneId) return;
    let cancelled = false; // ignore the result if the screen closed meanwhile
    getStool(db, undoneId)
      .then((entry) => {
        // Skip if the screen closed, the entry is gone, the user already
        // tapped, or the entry is still LIVE (only an undone entry is
        // corrected here; copying a live one would let SAVE make a duplicate).
        if (cancelled || !entry || !entry.deleted || touchedRef.current) return;
        setForm({ bristolType: entry.bristolType, symptoms: entry.symptoms });
        setPrefilled(true);
      })
      .catch(() => {
        // Pre-fill is a nicety: if it fails, the user just sees an empty form.
      });
    return () => {
      cancelled = true;
    };
  }, [db, undoneId]);

  // Edit: load the LIVE entry once, when opened with ?editId=.
  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    getLiveStool(db, editId)
      .then((entry) => {
        if (cancelled) return;
        if (!entry) {
          setEdit({ status: 'missing' });
          return;
        }
        const original = { bristolType: entry.bristolType, symptoms: entry.symptoms };
        setForm(original);
        setEdit({ status: 'ready', original });
      })
      .catch(() => {
        if (!cancelled) setEdit({ status: 'missing' });
      });
    return () => {
      cancelled = true;
    };
  }, [db, editId]);

  /** Every user change goes through here, so the pre-fill knows to stay out. */
  function changeForm(update: (f: StoolForm) => StoolForm) {
    touchedRef.current = true;
    setForm(update);
  }

  /** Flips one symptom on or off. `...` copies the old values, then overrides one. */
  function toggleSymptom(key: keyof StoolSymptoms, on: boolean) {
    changeForm((f) => ({ ...f, symptoms: { ...f.symptoms, [key]: on } }));
  }

  /** To "When was it?", at the top. */
  const scrollToTime = () => scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });

  /** SAVE (passed = true) or TRIED, NOTHING PASSED (passed = false). */
  async function save(passed: boolean) {
    if (savingRef.current) return; // 1. already saving: ignore the extra tap
    if (!when.stillPast()) {
      scrollToTime();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const entry = toNewStool(form, passed, when.moment()); // 2. form -> entry (pure)
      if (editId) {
        // Edit: change the entry in place (its time stays), then back to Today or History.
        if (!(await updateStool(db, editId, entry))) {
          // Deleted meanwhile (e.g. on another screen): trying again can't help.
          savingRef.current = false;
          setSaving(false);
          setEdit({ status: 'missing' });
          return;
        }
        setSaved(true);
        disablePrevention();
        router.back();
        return;
      }
      const id = await insertStool(db, entry); // 3. write it
      // 4. Saved: switch the guard off NOW, so the move to Saved isn't
      //    blocked (setSaved only takes effect on the next render, which may
      //    come after router.replace; it keeps the hook's input in step).
      setSaved(true);
      disablePrevention();
      // 5. REPLACE this screen with Saved, so Back from Saved doesn't come
      //    back to a form that's already been saved. We already know the
      //    symptoms, so pass the red flag along: the GP card then never
      //    depends on Saved reading the entry back (PR #42 review).
      const params = { id, ...when.params, ...(hasRedFlag(entry.symptoms) ? { redFlag: '1' } : {}) };
      router.replace({ pathname: '/saved', params });
    } catch {
      savingRef.current = false; // 6. let them try again (the form and its guard stay)
      setSaving(false);
      setError("Couldn't save. Please try again.");
    }
  }

  // In edit mode, nothing can be saved until the entry has loaded.
  const editBlocked = editId !== null && edit.status !== 'ready';
  const canSave = form.bristolType !== null && !when.missing && !saving && !editBlocked;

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
        <AppText weight="black" style={styles.title} accessibilityRole="header">
          {editId ? 'Change this entry' : 'What did it look like?'}
        </AppText>
        {editId && edit.status === 'missing' ? (
          <AppText color="brickText">This entry was deleted, so it can&apos;t be changed.</AppText>
        ) : null}

        <TimeField when={when} />

        {/* Group 1: the Bristol scale, a radio group (pick one). */}
        <View
          accessibilityRole="radiogroup"
          style={styles.group}
          onLayout={(e) => (typesYRef.current = e.nativeEvent.layout.y)}>
          {BRISTOL_TYPES.map((b) => (
            <BristolOption
              key={b.type}
              type={b.type}
              selected={form.bristolType === b.type}
              onSelect={(type) => changeForm((f) => ({ ...f, bristolType: type }))}
            />
          ))}
        </View>

        {/* Group 2: symptoms, checkboxes (tick any). */}
        <View style={styles.group}>
          <AppText weight="black" style={styles.subtitle}>
            Anything else?
          </AppText>
          <View style={styles.chips}>
            {SYMPTOM_CHIPS.map((c) => (
              <Chip
                key={c.key}
                label={c.label}
                tone={c.tone}
                selected={form.symptoms[c.key]}
                onToggle={(on) => toggleSymptom(c.key, on)}
              />
            ))}
          </View>
          {/* Blood or Black ticked: the GP card shows right here, as on the
              heartburn form. An edit goes back to Today or History (not Saved), which
              only shows a small triangle, so this is where an edit sees it. */}
          {hasRedFlag(form.symptoms) ? <GpCard /> : null}
        </View>
      </ScrollView>

      {/* Pinned footer: outside the ScrollView, so always on screen. */}
      <View style={styles.footer}>
        {error ? (
          <AppText color="brickText" accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </AppText>
        ) : null}
        <View style={styles.buttons}>
          <ChunkyButton
            label="TRIED, NOTHING PASSED"
            variant="outline"
            size="besideSave"
            onPress={() => save(false)}
            disabled={saving || editBlocked || when.missing}
            onPressDisabled={when.missing && !saving ? scrollToTime : undefined}
            accessibilityLabel={when.missing ? 'Tried, nothing passed, choose a time first' : undefined}
            style={styles.buttonWide}
          />
          <ChunkyButton
            label="SAVE"
            size="lg"
            onPress={() => save(true)}
            disabled={!canSave}
            // Greyed out for want of a type: a tap scrolls to the types, so it
            // always shows a result (CLAUDE.md Motion: respond fast).
            onPressDisabled={
              when.missing && !saving
                ? scrollToTime
                : form.bristolType === null && !saving && !editBlocked
                  ? () => scrollRef.current?.scrollTo({ y: typesYRef.current, animated: !reduceMotion })
                  : undefined
            }
            accessibilityLabel={
              when.missing ? 'Save, choose a time first' : form.bristolType === null ? 'Save, pick a type first' : 'Save'
            }
            style={styles.button}
          />
        </View>
      </View>

      {/* Shown when leaving was blocked because of unsaved choices. */}
      <ConfirmDialog
        visible={pendingLeave !== null}
        title="Discard this log?"
        message="You haven't saved these choices yet. If you leave now, they'll be lost."
        cancelLabel="Keep editing"
        confirmLabel="Discard"
        onCancel={keepEditing}
        onConfirm={discard}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.sm, paddingTop: spacing.sm },
  close: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.lg },
  title: { ...typeScale.title },
  subtitle: { ...typeScale.body },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderTopWidth: 2,
    borderTopColor: colors.track,
    backgroundColor: colors.bg,
  },
  buttons: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm },
  // The long label gets a bit more of the row, so it fits on 2 lines at 360dp.
  buttonWide: { flex: 1.3 },
  button: { flex: 1 },
  error: { textAlign: 'center' },
});
