// =============================================================================
// app/log-stool.tsx: the Log stool modal (FR-01 #5)
// -----------------------------------------------------------------------------
// Layout (docs/REDESIGN.md, Log stool):
//   top     "What did it look like?" + X (close, saves nothing)   <- pinned
//   lime    the picked type, large, its name and its range, then
//           all seven types in one row                            <- scrolls
//   middle  when (only for a past day) + symptom chips            <- scrolls
//   footer  Save, and "Nothing passed" as a link                  <- pinned
// The footer sits OUTSIDE the ScrollView, so Save is reachable without
// scrolling on every phone size (CLAUDE.md: a log takes under 10 seconds).
//
// Route params:
//   undoneId=<id>  Opened by Undo on the Saved screen: pre-fill the form with
//                  that (already soft-deleted) entry, so a mistake is quick to fix.
//   day=<YYYY-MM-DD>  "+ Add to this day" in History: a new log for that day,
//                  once its time is chosen (hooks/useEntryTime.ts). Undo on
//                  Saved also sends time=<HH:MM>.
//   editId=<id>    Opened by Edit on Today or in History: load that LIVE
//                  entry, and Save updates it (same time) and goes back to
//                  that screen, without the Saved screen.
//
// Leaving with unsaved choices (X, Android Back, closing the tab on web)
// asks "Discard this log?" first. An untouched form closes straight away.
// =============================================================================

import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BristolIcon } from '@/components/BristolIcon';
import { BristolOption } from '@/components/BristolOption';
import { Chip } from '@/components/Chip';
import { ColourTop, Ground } from '@/components/ColourTop';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { LogBody, LogFooter, LogHeader, Picked, Section, useLogPictureHeight } from '@/components/LogScreenParts';
import { ASPECT, Mascot } from '@/components/Mascot';
import { PictureRow } from '@/components/PictureTile';
import { PillButton } from '@/components/PillButton';
import { LoadError } from '@/components/DayLog';
import { GP_CARD_TITLE, GpCard } from '@/components/GpCard';
import { TextLink } from '@/components/TextLink';
import { TimeField } from '@/components/TimeField';
import { getLiveStool, getStool, insertStool, updateStool } from '@/db/db';
import { BRISTOL_TYPES, bristolInfo } from '@/lib/bristol';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useRevealCard } from '@/hooks/useRevealCard';
import { useEntryTime } from '@/hooks/useEntryTime';
import { oneParam } from '@/lib/params';
import {
  EMPTY_STOOL_FORM,
  hasRedFlag,
  hasUnsavedChoices,
  leaveDecision,
  rangeSentence,
  sameForm,
  SYMPTOM_LABEL,
  toNewStool,
  type StoolForm,
  type StoolSymptoms,
} from '@/lib/stool';
import { useTheme } from '@/hooks/useTheme';
import { spacing } from '@/theme';

/** The symptom chips, in screen order. Blood and Black are picked in the warning colour. */
const SYMPTOM_CHIPS: readonly { key: keyof StoolSymptoms; label: string; warning?: boolean }[] = [
  { key: 'urgency', label: SYMPTOM_LABEL.urgency },
  { key: 'straining', label: SYMPTOM_LABEL.straining },
  { key: 'pain', label: SYMPTOM_LABEL.pain },
  { key: 'mucus', label: SYMPTOM_LABEL.mucus },
  { key: 'blood', label: SYMPTOM_LABEL.blood, warning: true },
  { key: 'black', label: SYMPTOM_LABEL.black, warning: true },
];

/** The picture's height at most, and what the rest of the screen takes: so the chips and Save show without scrolling. */
const PICTURE = { max: 240, rest: 590 };
/** The drawing's width, as a share of that height. */
const DRAWING = 1.2;

export default function LogStoolScreen() {
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const pictureHeight = useLogPictureHeight(PICTURE);
  // oneParam: a missing, empty or repeated parameter becomes null (review fix B).
  const params = useLocalSearchParams<Record<'undoneId' | 'editId' | 'day' | 'time', string | string[] | undefined>>();
  const undoneId = oneParam(params.undoneId);
  const editId = oneParam(params.editId);
  const when = useEntryTime(params); // now, or a day and time (History's "+ Add to this day")
  // Edit mode: the entry as it was loaded ('loading' until then, 'missing' if
  // it was undone or never existed, 'failed' if the read itself went wrong: the
  // entry may still be there, so Try again). Save stays off until it's 'ready'.
  const [edit, setEdit] = useState<
    { status: 'loading' } | { status: 'ready'; original: StoolForm } | { status: 'missing' } | { status: 'failed' }
  >({ status: 'loading' });
  const [editAttempt, setEditAttempt] = useState(0);

  // The form: which type is picked and which symptoms are ticked.
  const [form, setForm] = useState<StoolForm>(EMPTY_STOOL_FORM);
  // True while saving: disables both buttons so a double-tap can't save twice.
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A ref changes instantly (state waits for the next render), so two taps
  // in the same frame still see `true` on the second one.
  const savingRef = useRef(false);
  // A greyed Save scrolls to what's missing: the types at the top, or the time.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const reduceMotion = useReduceMotion(); // Reduce Motion: jump there, don't glide
  const card = useRevealCard(scrollRef, reduceMotion); // Blood or Black ticked: the GP card comes into view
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
    // The ref is checked too: it's true from the very first tap of Save,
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
        // corrected here; copying a live one would let Save make a duplicate).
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
        if (!cancelled) setEdit({ status: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [db, editId, editAttempt]);

  /** Try again after a failed edit read. */
  function retryEdit() {
    setEdit({ status: 'loading' });
    setEditAttempt((n) => n + 1);
  }

  /** Every user change goes through here, so the pre-fill knows to stay out. */
  function changeForm(update: (f: StoolForm) => StoolForm) {
    touchedRef.current = true;
    setForm(update);
  }

  /** Flips one symptom on or off. `...` copies the old values, then overrides one. */
  function toggleSymptom(key: keyof StoolSymptoms, on: boolean) {
    card.reveal(on && (key === 'blood' || key === 'black') ? GP_CARD_TITLE : null, hasRedFlag(form.symptoms));
    changeForm((f) => ({ ...f, symptoms: { ...f.symptoms, [key]: on } }));
  }

  /** To "When was it?", just under the coloured top. */
  const scrollToTime = card.scrollToBody;

  /** Save (passed = true) or Nothing passed (passed = false). */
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
  // Until then the form is hidden too (as on Log heartburn): an empty form would
  // look like the entry had lost its answers, and taps on it would be overwritten.
  const showForm = !editBlocked;
  const canSave = form.bristolType !== null && !when.missing && !saving && !editBlocked;

  const picked = form.bristolType;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.page }]} edges={['bottom']}>
      <LogHeader color="topStool" title={editId ? 'Change this entry' : 'What did it look like?'} onClose={() => router.back()} />

      <ScrollView ref={scrollRef} onLayout={card.onViewLayout}>
        {/* Group 1: the Bristol scale, a radio group (pick one). */}
        {showForm ? (
          <ColourTop color="topStool">
            <Picked
              height={pictureHeight}
              title={picked ? bristolInfo(picked).label : 'Which is closest?'}
              message={picked ? rangeSentence(picked) : 'Tap the picture that looks most like it.'}>
              {picked ? (
                <>
                  <BristolIcon type={picked} size={pictureHeight * DRAWING} />
                  <Ground width={pictureHeight * DRAWING * 0.78} />
                </>
              ) : (
                <Mascot mood="thinking" size={pictureHeight / ASPECT} />
              )}
            </Picked>
            <PictureRow label="Stool type" count={BRISTOL_TYPES.length} overflow="scroll">
              {(width) =>
                BRISTOL_TYPES.map((b) => (
                  <BristolOption
                    key={b.type}
                    type={b.type}
                    width={width}
                    selected={picked === b.type}
                    onSelect={(type) => changeForm((f) => ({ ...f, bristolType: type }))}
                  />
                ))
              }
            </PictureRow>
          </ColourTop>
        ) : null}

        <LogBody onLayout={card.onBodyLayout}>
          {editId && edit.status === 'loading' ? <AppText color="muted">Loading this entry…</AppText> : null}
          {editId && edit.status === 'missing' ? (
            <AppText color="brickText">This entry was deleted, so it can&apos;t be changed.</AppText>
          ) : null}

          {editId && edit.status === 'failed' ? <LoadError text="Couldn't load this entry." onRetry={retryEdit} /> : null}

          <TimeField when={when} />

          {/* Group 2: symptoms, checkboxes (tick any). */}
          {showForm ? (
            <Section title="Anything else?" onLayout={card.onSectionLayout}>
              <View style={styles.chips}>
                {SYMPTOM_CHIPS.map((c) => (
                  <Chip
                    key={c.key}
                    label={c.label}
                    warning={c.warning}
                    selected={form.symptoms[c.key]}
                    onToggle={(on) => toggleSymptom(c.key, on)}
                  />
                ))}
              </View>
              {/* Blood or Black ticked: the GP card shows right here, as on the
                  heartburn form. An edit goes back to Today or History (not Saved), which
                  only shows a small triangle, so this is where an edit sees it:
                  it scrolls into view, and TalkBack announces it. */}
              {hasRedFlag(form.symptoms) ? (
                <View accessibilityLiveRegion="polite" onLayout={(e) => card.onCardLayout(GP_CARD_TITLE, e)} testID="red-flag-note">
                  <GpCard />
                </View>
              ) : null}
            </Section>
          ) : null}
        </LogBody>
      </ScrollView>

      {/* Pinned footer: outside the ScrollView, so always on screen. */}
      <LogFooter error={error}>
        <PillButton
          label="Save"
          size="lg"
          onPress={() => save(true)}
          disabled={!canSave}
          // Greyed out for want of a type: a tap scrolls up to the types, so it
          // always shows a result (CLAUDE.md Motion: respond fast).
          onPressDisabled={
            when.missing && !saving
              ? scrollToTime
              : picked === null && !saving && !editBlocked
                ? () => scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion })
                : undefined
          }
          // Only ask for a type while the types are on screen (not on an edit that hasn't loaded).
          accessibilityLabel={
            when.missing ? 'Save, choose a time first' : picked === null && showForm ? 'Save, pick a type first' : 'Save'
          }
        />
        <TextLink
          label="Nothing passed"
          onPress={() => save(false)}
          disabled={saving || editBlocked || when.missing}
          onPressDisabled={when.missing && !saving ? scrollToTime : undefined}
          accessibilityLabel={`Tried, nothing passed${when.missing ? ', choose a time first' : ''}`}
        />
      </LogFooter>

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
  safe: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
