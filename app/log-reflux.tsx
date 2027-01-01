// =============================================================================
// app/log-reflux.tsx: the Log heartburn modal (Stage 6, FR-03 #7)
// -----------------------------------------------------------------------------
// Layout (Loobly Wireframes, LogReflux artboard):
//   top     X (close, saves nothing)
//   middle  "Heartburn or reflux?" · How bad? (1-5, pick one) ·
//           What did you feel? · When did it start? · Anything help? ·
//           the chest-pain line (last)                                <- scrolls
//   footer  error (if any) · NO HEARTBURN | SAVE                      <- pinned
//
// The chest-pain line is always part of the screen (CLAUDE.md, FR-03
// Scenario 4): last in the scroll area, in small text, in every state (the
// form, or the message while an edit loads, fails or is gone). It was pinned
// in the footer, then under "When did it start?"; both dominated the screen
// (your calls, 2026-12-30). There's no "Pick 1–5" hint: SAVE simply stays off
// until a severity is picked (removed 2026-12-30).
//
// Ticking Trouble swallowing or Vomiting shows the "Contact your GP soon"
// card right away, under "What did you feel?" (FR-03 Scenario 3), so the
// advice never depends on reaching Saved: an edit goes straight back.
// Saved shows it too; Today and History only show a small hazard triangle on the entry.
//
// NO HEARTBURN saves severity 0 with no tags (FR-03 Scenario 2). If you've
// already picked something, it asks first, so your choices are never thrown
// away without a word.
//
// Route params, same as Log meal:
//   undoneId=<id>  Opened by Undo on Saved: pre-fill with that undone entry.
//   day=<YYYY-MM-DD>  "+ Add to this day" in History: a new log for that day,
//                  once its time is chosen (hooks/useEntryTime.ts). Undo on
//                  Saved also sends time=<HH:MM>.
//   editId=<id>    Opened by Edit on Today or in History: load that live entry; SAVE (or
//                  NO HEARTBURN) updates it (same time) and goes back there.
//
// Leaving with unsaved choices asks "Discard this log?" (leaveDecision in
// lib/stool.ts). Full log (CLAUDE.md Motion): it writes first (it's fast),
// then opens Saved. No spinner.
// =============================================================================

import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { ChestPainNotice } from '@/components/ChestPainNotice';
import { Chip } from '@/components/Chip';
import { ChunkyButton } from '@/components/ChunkyButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { GpCard } from '@/components/GpCard';
import { SeverityOption } from '@/components/SeverityOption';
import { TimeField } from '@/components/TimeField';
import { getLiveReflux, getReflux, insertReflux, updateReflux } from '@/db/db';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useEntryTime } from '@/hooks/useEntryTime';
import { oneParam } from '@/lib/params';
import {
  EMPTY_REFLUX_FORM,
  EPISODE_SEVERITIES,
  hasRefluxRedFlag,
  hasUnsavedRefluxChoices,
  noHeartburn,
  REFLUX_GP_MESSAGE,
  REFLUX_GP_TITLE,
  refluxFormOf,
  refluxTagsInGroup,
  sameRefluxForm,
  SEVERITY_LABEL,
  toggleRefluxTag,
  toNewReflux,
  type NewReflux,
  type RefluxForm,
  type RefluxTagGroup,
} from '@/lib/reflux';
import { leaveDecision } from '@/lib/stool';
import { colors, spacing, touchTarget, typeScale } from '@/theme';

/** The three tag headings, in screen order (wireframe). */
const TAG_SECTIONS: readonly { group: RefluxTagGroup; title: string }[] = [
  { group: 'feel', title: 'What did you feel?' },
  { group: 'start', title: 'When did it start?' },
  { group: 'help', title: 'Anything help?' },
];

/** Above this font size, "HEARTBURN" no longer fits half a narrow phone. */
const STACK_ABOVE_FONT_SCALE = 1.6;

export default function LogRefluxScreen() {
  const stacked = useWindowDimensions().fontScale > STACK_ABOVE_FONT_SCALE;
  const db = useSQLiteContext();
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
  const touchedRef = useRef(false); // a late pre-fill must not overwrite taps
  // Edit mode: loading until the entry is read; missing if undone or unknown;
  // failed if the read itself went wrong (the entry may still exist: Try again).
  const [edit, setEdit] = useState<
    { status: 'loading' } | { status: 'ready'; original: RefluxForm } | { status: 'missing' } | { status: 'failed' }
  >({ status: 'loading' });
  const [editAttempt, setEditAttempt] = useState(0);
  const [prefillFailed, setPrefillFailed] = useState(false);
  const [prefillAttempt, setPrefillAttempt] = useState(0);
  // NO HEARTBURN tapped with choices on screen: ask before dropping them.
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

  /** To "When was it?", at the top. */
  const scrollToTime = () => scrollRef.current?.scrollTo({ y: 0, animated: !reduceMotion });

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
      const redFlag = entry.severity > 0 && hasRefluxRedFlag(entry.tags);
      router.replace({ pathname: '/saved', params: { id, kind: 'reflux', ...when.params, ...(redFlag ? { redFlag: '1' } : {}) } });
    } catch {
      savingRef.current = false;
      setSaving(false);
      setError("Couldn't save. Please try again.");
    }
  }

  /** NO HEARTBURN: straight away on an empty form, otherwise ask first. */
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
  const onPressWithoutTime = when.missing && !saving ? scrollToTime : undefined;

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
          {editId ? 'Change this heartburn log' : 'Heartburn or reflux?'}
        </AppText>
        {editId && edit.status === 'loading' ? <AppText color="muted">Loading this entry…</AppText> : null}
        {editId && edit.status === 'missing' ? (
          <AppText color="brickText">This entry was deleted, so it can&apos;t be changed.</AppText>
        ) : null}
        {editId && edit.status === 'failed' ? (
          <View style={styles.group}>
            <AppText color="brickText">Couldn&apos;t load this entry.</AppText>
            <ChunkyButton label="Try again" variant="outline" onPress={retryEdit} />
          </View>
        ) : null}
        {prefillFailed ? (
          <View style={styles.group}>
            <AppText color="brickText">Couldn&apos;t bring back your last choices.</AppText>
            <ChunkyButton label="Try again" variant="outline" onPress={retryPrefill} />
          </View>
        ) : null}

        <TimeField when={when} />

        {showForm ? (
          <>
            {/* Group 1: how bad, pick one. The picked word shows on the right. */}
            <View style={styles.group}>
              <View style={styles.severityHeading}>
                <AppText weight="black" style={styles.subtitle} accessibilityRole="header">
                  How bad?
                </AppText>
                {form.severity !== null ? (
                  <AppText weight="black" color="mustardText">
                    {SEVERITY_LABEL[form.severity]}
                  </AppText>
                ) : null}
              </View>
              <View accessibilityRole="radiogroup" style={styles.severities}>
                {EPISODE_SEVERITIES.map((s) => (
                  <SeverityOption
                    key={s}
                    severity={s}
                    selected={form.severity === s}
                    lit={form.severity !== null && s <= form.severity}
                    onSelect={(picked) => changeForm((f) => ({ ...f, severity: picked }))}
                  />
                ))}
              </View>
            </View>

            {/* Groups 2-4: tick any. One colour (mustard, heartburn) for every chip. */}
            {TAG_SECTIONS.map((section) => (
              <View key={section.group} style={styles.group}>
                <AppText weight="black" style={styles.subtitle} accessibilityRole="header">
                  {section.title}
                </AppText>
                <View style={styles.chips}>
                  {refluxTagsInGroup(section.group).map((t) => (
                    <Chip
                      key={t.key}
                      label={t.label}
                      tone="mustard"
                      selected={form.tags.has(t.key)}
                      onToggle={(on) => changeForm((f) => toggleRefluxTag(f, t.key, on))}
                    />
                  ))}
                </View>
                {/* The GP card appears as soon as a red flag is ticked, right
                    under the symptoms. TalkBack announces it (live region). */}
                {section.group === 'feel' && hasRefluxRedFlag(form.tags) ? (
                  <View accessibilityLiveRegion="polite">
                    <GpCard title={REFLUX_GP_TITLE} message={REFLUX_GP_MESSAGE} />
                  </View>
                ) : null}
              </View>
            ))}
          </>
        ) : null}
        {/* The chest-pain line: always shown, last on the screen, in every
            state (form, edit loading, failed or gone). */}
        <ChestPainNotice />
      </ScrollView>

      {/* Pinned footer: always on screen. */}
      <View style={styles.footer}>
        {error ? (
          <AppText color="brickText" accessibilityLiveRegion="polite" style={styles.center}>
            {error}
          </AppText>
        ) : null}
        {/* Side by side, in the same shares as on Log stool; stacked at a very large font. */}
        <View style={[styles.buttons, stacked && styles.buttonsStacked]}>
          <ChunkyButton
            label="NO HEARTBURN"
            variant="outline"
            size="besideSave"
            onPress={tapNoHeartburn}
            disabled={!canSaveNone}
            onPressDisabled={onPressWithoutTime}
            accessibilityLabel={when.missing ? 'No heartburn, choose a time first' : 'No heartburn'}
            style={stacked ? undefined : styles.buttonWide}
          />
          <ChunkyButton
            label="SAVE"
            size="lg"
            onPress={() => saveEntry(toNewReflux(form, when.moment()))}
            disabled={!canSave}
            onPressDisabled={onPressWithoutTime}
            accessibilityLabel={
              when.missing ? 'Save, choose a time first' : form.severity === null ? 'Save, pick how bad it was first' : 'Save'
            }
            style={stacked ? undefined : styles.button}
          />
        </View>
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
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.sm, paddingTop: spacing.sm },
  close: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.lg },
  title: { ...typeScale.title },
  subtitle: { ...typeScale.body },
  group: { gap: spacing.sm },
  severityHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  severities: { flexDirection: 'row', gap: spacing.sm },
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
  buttonsStacked: { flexDirection: 'column' },
  // The longer label gets a bit more of the row, so it fits on 1 line at 360dp.
  buttonWide: { flex: 1.3 },
  button: { flex: 1 },
  center: { textAlign: 'center' },
});
