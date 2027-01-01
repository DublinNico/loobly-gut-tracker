// =============================================================================
// app/log-reflux.tsx: the Log heartburn modal (Stage 6, FR-03 #7)
// -----------------------------------------------------------------------------
// Layout (docs/REDESIGN.md, Heartburn):
//   top     "Heartburn or reflux?" + X (close, saves nothing)        <- pinned
//   yellow  a flame that grows with "How bad?", its word, five flames  <- scrolls
//   middle  What did you feel? · When did it start? · Anything help?   <- scrolls
//   footer  error · Save · "No heartburn"        <- pinned
//
// Ticking Chest pain shows when to call 112 or 999, and only then: nobody else
// sees it (the owner's decision, 2027-01-01). Ticking Trouble swallowing or Vomiting shows the "Contact your GP soon"
// card right away, under "What did you feel?" (FR-03 Scenario 3), so the
// advice never depends on reaching Saved: an edit goes straight back.
// Saved shows it too; Today and History only show a small hazard triangle on the entry.
//
// No heartburn saves severity 0 with no tags (FR-03 Scenario 2). If you've
// already picked something, it asks first, so your choices are never thrown
// away without a word.
//
// Route params, same as Log meal:
//   undoneId=<id>  Opened by Undo on Saved: pre-fill with that undone entry.
//   day=<YYYY-MM-DD>  "+ Add to this day" in History: a new log for that day,
//                  once its time is chosen (hooks/useEntryTime.ts). Undo on
//                  Saved also sends time=<HH:MM>.
//   editId=<id>    Opened by Edit on Today or in History: load that live entry; Save (or
//                  No heartburn) updates it (same time) and goes back there.
//
// Leaving with unsaved choices asks "Discard this log?" (leaveDecision in
// lib/stool.ts). Full log (CLAUDE.md Motion): it writes first (it's fast),
// then opens Saved. No spinner.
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
import { ASPECT, Mascot } from '@/components/Mascot';
import { PictureRow } from '@/components/PictureTile';
import { PillButton } from '@/components/PillButton';
import { GpCard } from '@/components/GpCard';
import { Flame, SeverityOption } from '@/components/SeverityOption';
import { TextLink } from '@/components/TextLink';
import { TimeField } from '@/components/TimeField';
import { getLiveReflux, getReflux, insertReflux, updateReflux } from '@/db/db';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useRevealCard } from '@/hooks/useRevealCard';
import { useEntryTime } from '@/hooks/useEntryTime';
import { oneParam } from '@/lib/params';
import {
  EMPTY_REFLUX_FORM,
  EPISODE_SEVERITIES,
  hasUnsavedRefluxChoices,
  noHeartburn,
  refluxFlag,
  refluxNotes,
  refluxFormOf,
  refluxTagsInGroup,
  sameRefluxForm,
  SEVERITY_LABEL,
  toggleRefluxTag,
  toNewReflux,
  type EpisodeSeverity,
  type NewReflux,
  type RefluxForm,
  type RefluxTag,
  type RefluxTagGroup,
} from '@/lib/reflux';
import { leaveDecision } from '@/lib/stool';
import { useTheme } from '@/hooks/useTheme';
import { spacing } from '@/theme';

/** The three tag headings, in screen order (wireframe). */
const TAG_SECTIONS: readonly { group: RefluxTagGroup; title: string }[] = [
  { group: 'feel', title: 'What did you feel?' },
  { group: 'start', title: 'When did it start?' },
  { group: 'help', title: 'Anything help?' },
];

/** The flame's height at most, and what the rest of the screen needs. */
const PICTURE = { max: 150, rest: 590 };
/** The flame grows with how bad it was: its share of the picture's height. */
const FLAME_SHARE: Record<EpisodeSeverity, number> = { 1: 0.6, 2: 0.7, 3: 0.8, 4: 0.9, 5: 1 };

export default function LogRefluxScreen() {
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const pictureHeight = useLogPictureHeight(PICTURE);
  const params = useLocalSearchParams<Record<'undoneId' | 'editId' | 'day' | 'time', string | string[] | undefined>>();
  const undoneId = oneParam(params.undoneId);
  const editId = oneParam(params.editId);
  const when = useEntryTime(params); // now, or a day and time (History's "+ Add to this day")

  const [form, setForm] = useState<RefluxForm>(EMPTY_REFLUX_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false); // instant double-tap guard
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const reduceMotion = useReduceMotion();
  const card = useRevealCard(scrollRef, reduceMotion); // a red flag ticked: its card comes into view
  const touchedRef = useRef(false); // a late pre-fill must not overwrite taps
  // Edit mode: loading until the entry is read; missing if undone or unknown;
  // failed if the read itself went wrong (the entry may still exist: Try again).
  const [edit, setEdit] = useState<
    { status: 'loading' } | { status: 'ready'; original: RefluxForm } | { status: 'missing' } | { status: 'failed' }
  >({ status: 'loading' });
  const [editAttempt, setEditAttempt] = useState(0);
  const [prefillFailed, setPrefillFailed] = useState(false);
  const [prefillAttempt, setPrefillAttempt] = useState(0);
  // No heartburn tapped with choices on screen: ask before dropping them.
  const [confirmNone, setConfirmNone] = useState(false);

  // ---- "Discard this log?" guard (same rules as Log stool and Log meal) ----
  const [pendingLeave, setPendingLeave] = useState<{ repeat: () => void } | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [saved, setSaved] = useState(false);
  const unsavedChoices = editId
    ? edit.status === 'ready' && !sameRefluxForm(form, edit.original)
    : hasUnsavedRefluxChoices(form) || when.changed;
  const decision = leaveDecision({ unsavedChoices, prefilled, saving, saved, discarding });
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

  // Undo pre-fill: copy an UNDONE entry's choices once (never a live one).
  // "No heartburn" (0) has no choices to bring back, so the form stays empty.
  useEffect(() => {
    if (!undoneId) return;
    let cancelled = false;
    getReflux(db, undoneId)
      .then((entry) => {
        if (cancelled || !entry || !entry.deleted || touchedRef.current || entry.severity === 0) return;
        setForm(refluxFormOf(entry));
        setPrefilled(true);
      })
      .catch(() => {
        if (!cancelled && !touchedRef.current) setPrefillFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [db, undoneId, prefillAttempt]);

  // Edit: load the LIVE entry once (and again after Try again).
  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    getLiveReflux(db, editId)
      .then((entry) => {
        if (cancelled) return;
        if (!entry) {
          setEdit({ status: 'missing' });
          return;
        }
        const original = refluxFormOf(entry);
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

  function retryEdit() {
    setEdit({ status: 'loading' });
    setEditAttempt((n) => n + 1);
  }

  function retryPrefill() {
    setPrefillFailed(false);
    setPrefillAttempt((n) => n + 1);
  }

  /** Every user change goes through here, so a pre-fill knows to stay out. */
  function changeForm(update: (f: RefluxForm) => RefluxForm) {
    touchedRef.current = true;
    setPrefillFailed(false);
    setForm(update);
  }

  /** Flips a tag; ticking a red flag brings its card into view. */
  function toggleTag(tag: RefluxTag, on: boolean) {
    const title = on ? (refluxNotes([tag])[0]?.title ?? null) : null;
    card.reveal(title, refluxNotes(form.tags).some((note) => note.title === title));
    changeForm((f) => toggleRefluxTag(f, tag, on));
  }

  /** To "When was it?". */
  const scrollToTime = card.scrollToBody;
  /** To the flames, at the top. */
  const scrollToTop = () => scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });

  /**
   * Saves `entry` (new, or an update in edit mode), then opens Saved (new) or
   * goes back to Today or History (edit). One save at a time.
   */
  async function saveEntry(entry: NewReflux) {
    if (savingRef.current) return;
    if (!when.stillPast()) {
      scrollToTime();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      if (editId) {
        if (!(await updateReflux(db, editId, entry))) {
          // Deleted meanwhile: trying again can't help.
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
      const id = await insertReflux(db, entry);
      setSaved(true);
      disablePrevention();
      // "No heartburn" after Chest pain: the card said the pain isn't heartburn, so
      // that's a fair answer. Saved still shows when to call 112, and no cheering.
      const redFlag = entry.severity > 0 ? refluxFlag(entry.tags) : form.tags.has('chest_pain') ? refluxFlag(['chest_pain']) : undefined;
      router.replace({ pathname: '/saved', params: { id, kind: 'reflux', ...when.params, ...(redFlag ? { redFlag } : {}) } });
    } catch {
      savingRef.current = false;
      setSaving(false);
      setError("Couldn't save. Please try again.");
    }
  }

  /** No heartburn: straight away on an empty form, otherwise ask first. */
  function tapNoHeartburn() {
    if (savingRef.current) return;
    if (hasUnsavedRefluxChoices(form)) {
      setConfirmNone(true);
      return;
    }
    saveEntry(noHeartburn(when.moment()));
  }

  const editBlocked = editId !== null && edit.status !== 'ready';
  const showForm = editId === null || edit.status === 'ready';
  const canSave = form.severity !== null && !when.missing && !saving && !editBlocked;
  const canSaveNone = !when.missing && !saving && !editBlocked;
  /** A greyed button for want of a time: a tap scrolls up to "When was it?". */
  const needsTime = when.missing && !saving;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.page }]} edges={['bottom']}>
      <LogHeader
        color="topHeartburn"
        title={editId ? 'Change this heartburn log' : 'Heartburn or reflux?'}
        onClose={() => router.back()}
      />

      <ScrollView ref={scrollRef} onLayout={card.onViewLayout}>
        {/* Group 1: how bad, pick one. The picked word shows large above the flames. */}
        {showForm ? (
          <ColourTop color="topHeartburn">
            <Picked height={pictureHeight} title={form.severity !== null ? SEVERITY_LABEL[form.severity] : 'How bad was it?'}>
              {form.severity !== null ? (
                <Flame size={pictureHeight * FLAME_SHARE[form.severity]} />
              ) : (
                <Mascot mood="thinking" size={pictureHeight / ASPECT} />
              )}
            </Picked>
            <PictureRow label="How bad?" count={EPISODE_SEVERITIES.length}>
              {(width) =>
                EPISODE_SEVERITIES.map((s) => (
                  <SeverityOption
                    key={s}
                    severity={s}
                    width={width}
                    selected={form.severity === s}
                    onSelect={(picked) => changeForm((f) => ({ ...f, severity: picked }))}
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
          {prefillFailed ? <LoadError text="Couldn't bring back your last choices." onRetry={retryPrefill} /> : null}

          <TimeField when={when} />

          {/* Groups 2-4: tick any. */}
          {showForm
            ? TAG_SECTIONS.map((section) => (
                <Section
                  key={section.group}
                  title={section.title}
                  onLayout={section.group === 'feel' ? card.onSectionLayout : undefined}>
                  <View style={styles.chips}>
                    {refluxTagsInGroup(section.group).map((t) => (
                      <Chip
                        key={t.key}
                        label={t.label}
                        selected={form.tags.has(t.key)}
                        onToggle={(on) => toggleTag(t.key, on)}
                      />
                    ))}
                  </View>
                  {/* The GP card appears as soon as a red flag is ticked, right
                      under the symptoms. TalkBack announces it (live region). */}
                  {section.group === 'feel'
                    ? refluxNotes(form.tags).map((note) => (
                        <View key={note.title} accessibilityLiveRegion="polite" onLayout={(e) => card.onCardLayout(note.title, e)} testID="red-flag-note">
                          <GpCard {...note} />
                        </View>
                      ))
                    : null}
                </Section>
              ))
            : null}
        </LogBody>
      </ScrollView>

      {/* Pinned footer: always on screen. */}
      <LogFooter error={error}>
        <PillButton
          label="Save"
          size="lg"
          onPress={() => saveEntry(toNewReflux(form, when.moment()))}
          disabled={!canSave}
          onPressDisabled={needsTime ? scrollToTime : form.severity === null && showForm && !saving ? scrollToTop : undefined}
          // Only ask how bad it was while the flames are on screen (not on an edit that hasn't loaded).
          accessibilityLabel={
            when.missing
              ? 'Save, choose a time first'
              : form.severity === null && showForm
                ? 'Save, pick how bad it was first'
                : 'Save'
          }
        />
        <TextLink
          label="No heartburn"
          onPress={tapNoHeartburn}
          disabled={!canSaveNone}
          onPressDisabled={needsTime ? scrollToTime : undefined}
          accessibilityLabel={when.missing ? 'No heartburn, choose a time first' : 'No heartburn'}
        />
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
        visible={confirmNone}
        title="Save no heartburn instead?"
        message="The choices you picked on this screen won't be saved."
        cancelLabel="Keep editing"
        confirmLabel="No heartburn"
        onCancel={() => setConfirmNone(false)}
        onConfirm={() => {
          setConfirmNone(false);
          saveEntry(noHeartburn(when.moment()));
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
