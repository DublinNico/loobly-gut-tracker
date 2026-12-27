// =============================================================================
// app/log-meal.tsx: the Log meal modal (Stage 5, FR-02 #6)
// -----------------------------------------------------------------------------
// Layout (Loobly Wireframes, LogMeal artboard; favourites come in Stage 5b):
//   top     X (close, saves nothing) + "What did you eat?"
//   middle  meal type (pick one) · description (optional) ·
//           what was in it (food and drink) · anything else about it  <- scrolls
//   footer  SAVE MEAL                                                   <- pinned
//
// Route params, same as Log stool:
//   undoneId=<id>  Opened by Undo on Saved: pre-fill with that undone meal.
//   editId=<id>    Opened by Edit on Today: load that live meal; SAVE MEAL
//                  updates it (same time) and goes back to Today.
//
// Leaving with unsaved choices asks "Discard this log?" first (the same rules
// as Log stool: leaveDecision in lib/stool.ts).
// =============================================================================

import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { ChunkyButton } from '@/components/ChunkyButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { getLiveMeal, getMeal, insertMeal, updateMeal } from '@/db/db';
import type { SavedMeal } from '@/db/queries';
import {
  EMPTY_MEAL_FORM,
  hasUnsavedMealChoices,
  MAX_DESCRIPTION,
  MEAL_TYPES,
  sameMealForm,
  tagsInGroup,
  toggleTag,
  toNewMeal,
  type MealForm,
  type MealTagGroup,
} from '@/lib/meal';
import { oneParam } from '@/lib/params';
import { leaveDecision } from '@/lib/stool';
import { colors, fonts, radii, spacing, touchTarget } from '@/theme';

/** The two tag headings, in screen order. */
const TAG_SECTIONS: readonly { group: MealTagGroup; title: string }[] = [
  { group: 'contents', title: 'What was in it? (food and drink)' },
  { group: 'about', title: 'Anything else about this meal?' },
];

/** A saved meal's choices as a form. */
const formOf = (m: SavedMeal): MealForm => ({
  mealType: m.mealType,
  tags: new Set(m.tags),
  description: m.description ?? '',
});

export default function LogMealScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ undoneId?: string | string[]; editId?: string | string[] }>();
  const undoneId = oneParam(params.undoneId);
  const editId = oneParam(params.editId);

  const [form, setForm] = useState<MealForm>(EMPTY_MEAL_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false); // instant double-tap guard
  const touchedRef = useRef(false); // a late pre-fill must not overwrite taps
  // Edit mode: loading until the meal is read; missing if undone or unknown;
  // failed if the read itself went wrong (the meal may still exist: Try again).
  const [edit, setEdit] = useState<
    { status: 'loading' } | { status: 'ready'; original: MealForm } | { status: 'missing' } | { status: 'failed' }
  >({ status: 'loading' });
  const [editAttempt, setEditAttempt] = useState(0); // bumping it re-runs the read
  // Undo pre-fill: if reading the undone meal fails, offer Try again (PR #46 review).
  const [prefillFailed, setPrefillFailed] = useState(false);
  const [prefillAttempt, setPrefillAttempt] = useState(0);

  // ---- "Discard this log?" guard (same rules as Log stool) -----------------
  const [pendingLeave, setPendingLeave] = useState<{ repeat: () => void } | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [saved, setSaved] = useState(false);
  const unsavedChoices = editId
    ? edit.status === 'ready' && !sameMealForm(form, edit.original)
    : hasUnsavedMealChoices(form);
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

  // Undo pre-fill: copy an UNDONE meal's choices once (never a live one).
  useEffect(() => {
    if (!undoneId) return;
    let cancelled = false;
    getMeal(db, undoneId)
      .then((meal) => {
        if (cancelled || !meal || !meal.deleted || touchedRef.current) return;
        setForm(formOf(meal));
        setPrefilled(true);
      })
      .catch(() => {
        // The meal is already undone, so say so and offer Try again rather
        // than silently showing a blank form. Choices made meanwhile are kept.
        if (!cancelled && !touchedRef.current) setPrefillFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [db, undoneId, prefillAttempt]);

  // Edit: load the LIVE meal once.
  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    getLiveMeal(db, editId)
      .then((meal) => {
        if (cancelled) return;
        if (!meal) {
          setEdit({ status: 'missing' });
          return;
        }
        const original = formOf(meal);
        setForm(original);
        setEdit({ status: 'ready', original });
      })
      .catch(() => {
        // A failed read is not a deleted meal: offer Try again.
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

  /** Try again after a failed Undo pre-fill read. */
  function retryPrefill() {
    setPrefillFailed(false);
    setPrefillAttempt((n) => n + 1);
  }

  /** Every user change goes through here, so a pre-fill knows to stay out. */
  function changeForm(update: (f: MealForm) => MealForm) {
    touchedRef.current = true;
    // Once the user starts filling in, a pre-fill can no longer replace their
    // choices, so stop offering Try again for it (stage review, PR #46).
    setPrefillFailed(false);
    setForm(update);
  }

  async function save() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const meal = toNewMeal(form, new Date());
      if (editId) {
        if (!(await updateMeal(db, editId, meal))) {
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
      const id = await insertMeal(db, meal); // meal + tags, all or nothing
      setSaved(true);
      disablePrevention();
      router.replace({ pathname: '/saved', params: { id, kind: 'meal' } });
    } catch {
      savingRef.current = false;
      setSaving(false);
      setError("Couldn't save. Please try again.");
    }
  }

  const editBlocked = editId !== null && edit.status !== 'ready';
  // In edit mode the form only appears once the meal is loaded, so nothing
  // typed during loading can be overwritten by the loaded meal.
  const showForm = editId === null || edit.status === 'ready';
  const canSave = form.mealType !== null && !saving && !editBlocked;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {/* iOS: lift the content above the keyboard. Android resizes the window itself. */}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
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

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <AppText weight="black" style={styles.title} accessibilityRole="header">
            {editId ? 'Change this meal' : 'What did you eat?'}
          </AppText>
          {editId && edit.status === 'loading' ? <AppText color="muted">Loading this meal…</AppText> : null}
          {editId && edit.status === 'missing' ? (
            <AppText color="brickText">This meal was deleted, so it can&apos;t be changed.</AppText>
          ) : null}
          {editId && edit.status === 'failed' ? (
            <View style={styles.group}>
              <AppText color="brickText">Couldn&apos;t load this meal.</AppText>
              <ChunkyButton label="Try again" variant="outline" onPress={retryEdit} />
            </View>
          ) : null}
          {prefillFailed ? (
            <View style={styles.group}>
              <AppText color="brickText">Couldn&apos;t bring back your last choices.</AppText>
              <ChunkyButton label="Try again" variant="outline" onPress={retryPrefill} />
            </View>
          ) : null}

          {showForm ? (
            <>
              {/* Group 1: meal type, pick one. */}
              <View accessibilityRole="radiogroup" style={styles.chips}>
                {MEAL_TYPES.map((t) => (
                  <Chip
                    key={t.key}
                    label={t.label}
                    role="radio"
                    tone="terracotta"
                    selected={form.mealType === t.key}
                    onToggle={() => changeForm((f) => ({ ...f, mealType: t.key }))}
                  />
                ))}
              </View>

              {/* Group 2: an optional short description. */}
              <TextInput
                value={form.description}
                onChangeText={(text) => changeForm((f) => ({ ...f, description: text }))}
                placeholder="Describe it (optional)"
                placeholderTextColor={colors.muted}
                maxLength={MAX_DESCRIPTION}
                accessibilityLabel="Describe it (optional)"
                style={styles.input}
              />

              {/* Groups 3 and 4: tags, tick any. Food and drink first, then facts
                  about the meal itself (they're reflux triggers, not ingredients). */}
              {TAG_SECTIONS.map((section) => (
                <View key={section.group} style={styles.group}>
                  <AppText weight="black" style={styles.subtitle} accessibilityRole="header">
                    {section.title}
                  </AppText>
                  <View style={styles.chips}>
                    {tagsInGroup(section.group).map((t) => (
                      <Chip
                        key={t.key}
                        label={t.label}
                        tone="terracotta"
                        selected={form.tags.has(t.key)}
                        onToggle={(on) => changeForm((f) => toggleTag(f, t.key, on))}
                      />
                    ))}
                  </View>
                </View>
              ))}
            </>
          ) : null}
        </ScrollView>

        {/* Pinned footer: outside the ScrollView, so always on screen. */}
        <View style={styles.footer}>
          {error ? (
            <AppText color="brickText" accessibilityLiveRegion="polite" style={styles.center}>
              {error}
            </AppText>
          ) : null}
          <ChunkyButton
            label="SAVE MEAL"
            size="lg"
            onPress={save}
            disabled={!canSave}
            accessibilityLabel={form.mealType === null ? 'Save meal, pick a meal type first' : 'Save meal'}
          />
        </View>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={pendingLeave !== null}
        title="Discard this log?"
        message="You haven't saved these choices yet. If you leave now, they'll be lost."
        cancelLabel="Keep editing"
        confirmLabel="Discard"
        onCancel={() => setPendingLeave(null)}
        onConfirm={discard}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { paddingHorizontal: spacing.sm, paddingTop: spacing.sm },
  close: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.md, paddingBottom: spacing.lg, gap: spacing.lg },
  title: { fontSize: 24 },
  subtitle: { fontSize: 17 },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  input: {
    minHeight: touchTarget + spacing.xs,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.ink,
  },
  footer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderTopWidth: 2,
    borderTopColor: colors.track,
    backgroundColor: colors.bg,
  },
  center: { textAlign: 'center' },
});
