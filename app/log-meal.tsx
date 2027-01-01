// =============================================================================
// app/log-meal.tsx: the Log meal modal (Stage 5 and 5b, FR-02 #6)
// -----------------------------------------------------------------------------
// Layout (Loobly Wireframes, LogMeal artboard):
//   top     X (close, saves nothing) + "What did you eat?"
//   middle  your favourites · recent meals (Stage 5b, below) ·
//           meal type (pick one) · description (optional) ·
//           what was in it (food and drink) · anything else about it  <- scrolls
//   footer  SAVE MEAL                                                   <- pinned
//
// Route params, same as Log stool:
//   undoneId=<id>  Opened by Undo on Saved: pre-fill with that undone meal.
//   day=<YYYY-MM-DD>  "+ Add to this day" in History: a new log for that day,
//                  once its time is chosen (hooks/useEntryTime.ts). Undo on
//                  Saved also sends time=<HH:MM>.
//   editId=<id>    Opened by Edit on Today or in History: load that live meal; SAVE MEAL
//                  updates it (same time) and goes back there.
//
// Leaving with unsaved choices asks "Discard this log?" first (the same rules
// as Log stool: leaveDecision in lib/stool.ts).
//
// Logging a past meal again (Stage 5b, FR-02 Scenario 2), new logs only:
//   - "Your favourites" then "Recent meals" sit at the top (most-used first),
//     up to 3 each. LOG IT logs that meal straight away and opens Saved,
//     where Undo catches a mistake.
//   - Recent meals = the newest of each different meal you logged with a
//     description; "Save as favourite" moves one into Your favourites.
//   - "Save as a favourite too" (shown once there's a description, which
//     becomes its name) saves a new meal as a favourite at the same time.
//   - Below the lists, "Log a new meal" starts the normal form.
// =============================================================================

import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { ChunkyButton } from '@/components/ChunkyButton';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { MealPickRow } from '@/components/MealPickRow';
import { TimeField } from '@/components/TimeField';
import {
  favouriteFromMeal,
  getLiveMeal,
  getMeal,
  insertMeal,
  listFavourites,
  listRecentMeals,
  logFavourite,
  logMealAgain,
  removeFavourite,
  updateMeal,
} from '@/db/db';
import type { Favourite, RecentMeal, SavedMeal } from '@/db/queries';
import {
  EMPTY_MEAL_FORM,
  hasContentTag,
  hasUnsavedMealChoices,
  MAX_DESCRIPTION,
  mealSaveBlock,
  MEAL_TYPE_LABEL,
  MEAL_TYPES,
  sameMealForm,
  tagsInGroup,
  toggleTag,
  toNewMeal,
  type MealForm,
  type MealTag,
  type MealTagGroup,
  type MealType,
} from '@/lib/meal';
import { useReduceMotion } from '@/hooks/useReduceMotion';
import { useEntryTime } from '@/hooks/useEntryTime';
import { oneParam } from '@/lib/params';
import { leaveDecision } from '@/lib/stool';
import { colors, fonts, radii, spacing, touchTarget, typeScale } from '@/theme';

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
  const params = useLocalSearchParams<Record<'undoneId' | 'editId' | 'day' | 'time', string | string[] | undefined>>();
  const undoneId = oneParam(params.undoneId);
  const editId = oneParam(params.editId);
  const when = useEntryTime(params); // now, or a day and time (History's "+ Add to this day")

  const [form, setForm] = useState<MealForm>(EMPTY_MEAL_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false); // instant double-tap guard
  const touchedRef = useRef(false); // a late pre-fill must not overwrite taps
  // A greyed SAVE MEAL (no contents ticked) scrolls to the food and drink tags (#56).
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const contentsYRef = useRef(0);
  const typesYRef = useRef(0); // ...and with no meal type, to "Which meal was it?"
  const reduceMotion = useReduceMotion(); // Reduce Motion: jump there, don't glide

  /** Scroll to y: glides, or jumps straight there with Reduce Motion. */
  function scrollToY(y: number) {
    scrollRef.current?.scrollTo({ y, animated: !reduceMotion });
  }
  /** Scroll so the food and drink tags are in view. */
  function scrollToContents() {
    scrollToY(contentsYRef.current);
  }

  /**
   * A favourite or recent meal saved before #56 with no food/drink tag: LOG IT
   * can't save it as it is, so it fills the form (type, tags, name) and
   * scrolls to the tags; the user ticks what was in it and taps SAVE MEAL.
   */
  function fillFromPick(pick: { name: string; mealType: MealType; tags: readonly MealTag[] }) {
    setError(null);
    changeForm(() => ({ mealType: pick.mealType, tags: new Set(pick.tags), description: pick.name }));
    // After the form re-renders with the pick in it.
    requestAnimationFrame(scrollToContents);
  }
  // Edit mode: loading until the meal is read; missing if undone or unknown;
  // failed if the read itself went wrong (the meal may still exist: Try again).
  const [edit, setEdit] = useState<
    { status: 'loading' } | { status: 'ready'; original: MealForm } | { status: 'missing' } | { status: 'failed' }
  >({ status: 'loading' });
  const [editAttempt, setEditAttempt] = useState(0); // bumping it re-runs the read
  // Undo pre-fill: if reading the undone meal fails, offer Try again (PR #46 review).
  const [prefillFailed, setPrefillFailed] = useState(false);
  const [prefillAttempt, setPrefillAttempt] = useState(0);
  // Past meals to log again (new logs only): favourites and recent meals,
  // read together, plus "Save as a favourite too" for a new meal.
  const [favs, setFavs] = useState<
    { status: 'loading' } | { status: 'loaded'; list: Favourite[]; recent: RecentMeal[] } | { status: 'failed' }
  >({ status: 'loading' });
  const [favAttempt, setFavAttempt] = useState(0);
  const [saveAsFavourite, setSaveAsFavourite] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<Favourite | null>(null);

  // ---- "Discard this log?" guard (same rules as Log stool) -----------------
  const [pendingLeave, setPendingLeave] = useState<{ repeat: () => void } | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [saved, setSaved] = useState(false);
  const unsavedChoices = editId
    ? edit.status === 'ready' && !sameMealForm(form, edit.original)
    : hasUnsavedMealChoices(form) || when.changed;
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

  // Favourites and recent meals: read once (and again after Try again or a change).
  useEffect(() => {
    if (editId) return; // editing one entry: no lists
    let cancelled = false;
    Promise.all([listFavourites(db), listRecentMeals(db)])
      .then(([list, recent]) => {
        if (!cancelled) setFavs({ status: 'loaded', list, recent });
      })
      .catch(() => {
        // The rest of the form still works; offer Try again for the list.
        if (!cancelled) setFavs({ status: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [db, editId, favAttempt]);

  /**
   * Read the lists again. After a change (save, remove, a gone item) the old
   * lists stay on screen until the new ones arrive, so nothing jumps under
   * the user's finger. Try again after a failed read shows loading first.
   */
  function reloadFavourites({ showLoading = false } = {}) {
    if (showLoading) setFavs({ status: 'loading' });
    setFavAttempt((n) => n + 1);
  }

  /**
   * Runs one list change (Save as favourite, Remove) with the screen locked,
   * like SAVE MEAL and LOG IT: the phone's database runs one all-or-nothing
   * save at a time, so a second tap must wait (stage review, PR 5b).
   */
  async function whileLocked(task: () => Promise<void>) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await task();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  /**
   * LOG IT: log a favourite or a recent meal (now, or at the chosen time), then open Saved (whose
   * Undo catches mistakes). `log` returns null if it was removed meanwhile.
   */
  async function logPick(log: () => Promise<string | null>, goneMessage: string) {
    if (savingRef.current) return; // double tap, or a SAVE MEAL already running
    if (when.missing) {
      when.ask();
      scrollToY(0);
      return;
    }
    if (!when.stillPast()) {
      scrollToY(0);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const id = await log();
      if (id === null) {
        // Removed meanwhile (e.g. on another screen): nothing was saved.
        savingRef.current = false;
        setSaving(false);
        setError(goneMessage);
        reloadFavourites();
        return;
      }
      setSaved(true);
      disablePrevention();
      router.replace({ pathname: '/saved', params: { id, kind: 'meal', ...when.params } });
    } catch {
      savingRef.current = false;
      setSaving(false);
      setError("Couldn't save. Please try again.");
    }
  }

  /** "Save as favourite" on a recent meal: it moves up into Your favourites. */
  async function saveRecentAsFavourite(meal: RecentMeal) {
    await whileLocked(async () => {
      try {
        if (!(await favouriteFromMeal(db, meal.id))) setError("That meal was deleted, so it can't be a favourite.");
      } catch {
        setError("Couldn't save that favourite. Please try again.");
      }
      reloadFavourites(); // either way, show what's really saved now
    });
  }

  /** "Remove": soft-deletes the favourite. Meals already logged from it stay. */
  async function confirmRemove() {
    const fav = pendingRemove;
    setPendingRemove(null);
    if (!fav) return;
    await whileLocked(async () => {
      try {
        await removeFavourite(db, fav.id);
      } catch {
        setError("Couldn't remove that favourite. Please try again.");
      }
      reloadFavourites();
    });
  }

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
    if (!when.stillPast()) {
      scrollToY(0);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const meal = toNewMeal(form, when.moment());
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
      // Meal + tags (+ the favourite, if ticked), all or nothing.
      const id = await insertMeal(db, meal, { saveAsFavourite });
      setSaved(true);
      disablePrevention();
      router.replace({ pathname: '/saved', params: { id, kind: 'meal', ...when.params } });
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
  // SAVE MEAL needs a meal type AND a food/drink tag or "None of these" (#56);
  // a description or "Large meal" alone isn't enough.
  const saveBlock = mealSaveBlock(form);
  const canSave = saveBlock === null && !when.missing && !saving && !editBlocked;
  const hasDescription = form.description.trim() !== '';
  const favList = favs.status === 'loaded' ? favs.list : [];
  const recentList = favs.status === 'loaded' ? favs.recent : [];
  const hasPicks = !editId && (favList.length > 0 || recentList.length > 0);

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

        <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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

          <TimeField when={when} />

          {/* Past meals first: the quickest way to log (new logs only). */}
          {!editId && favList.length > 0 ? (
            <View style={styles.group}>
              <AppText weight="black" style={styles.subtitle} accessibilityRole="header">
                Your favourites
              </AppText>
              {favList.map((f) => (
                <MealPickRow
                  key={f.id}
                  meal={f}
                  disabled={saving}
                  onLog={() =>
                    hasContentTag(f.tags)
                      ? logPick(() => logFavourite(db, f.id, when.moment()), 'That favourite was removed, so nothing was saved.')
                      : fillFromPick(f)
                  }
                  secondary={{
                    label: 'Remove',
                    // The type is in the label: two favourites can share a name.
                    accessibilityLabel: `Remove ${f.name}, ${MEAL_TYPE_LABEL[f.mealType]}, from favourites`,
                    onPress: () => setPendingRemove(f),
                  }}
                />
              ))}
            </View>
          ) : null}
          {!editId && recentList.length > 0 ? (
            <View style={styles.group}>
              <AppText weight="black" style={styles.subtitle} accessibilityRole="header">
                Recent meals
              </AppText>
              {recentList.map((m) => (
                <MealPickRow
                  key={m.id}
                  meal={m}
                  disabled={saving}
                  onLog={() =>
                    hasContentTag(m.tags)
                      ? logPick(() => logMealAgain(db, m.id, when.moment()), 'That meal was deleted, so nothing was saved.')
                      : fillFromPick(m)
                  }
                  secondary={{
                    label: 'Save as favourite',
                    accessibilityLabel: `Save ${m.name}, ${MEAL_TYPE_LABEL[m.mealType]}, as a favourite`,
                    onPress: () => saveRecentAsFavourite(m),
                  }}
                />
              ))}
            </View>
          ) : null}
          {!editId && favs.status === 'failed' ? (
            <View style={styles.group}>
              <AppText color="brickText">Couldn&apos;t load your past meals.</AppText>
              <ChunkyButton label="Try again" variant="outline" onPress={() => reloadFavourites({ showLoading: true })} />
            </View>
          ) : null}
          {hasPicks && showForm ? (
            <AppText weight="black" style={styles.subtitle} accessibilityRole="header">
              Log a new meal
            </AppText>
          ) : null}

          {showForm ? (
            <>
              {/* Group 1: meal type, pick one. Labelled, so it's clearly a step. */}
              <View style={styles.group} onLayout={(e) => (typesYRef.current = e.nativeEvent.layout.y)}>
                <AppText weight="black" style={styles.subtitle} accessibilityRole="header">
                  Which meal was it?
                </AppText>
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

              {/* Save as a favourite: needs a description, which becomes its name. */}
              {!editId ? (
                hasDescription ? (
                  <View style={styles.chips}>
                    <Chip
                      label="Save as a favourite too"
                      tone="terracotta"
                      selected={saveAsFavourite}
                      onToggle={setSaveAsFavourite}
                    />
                  </View>
                ) : (
                  <AppText color="muted">Add a description to save this meal as a favourite.</AppText>
                )
              ) : null}

              {/* Groups 3 and 4: tags, tick any. Food and drink first, then facts
                  about the meal itself (they're reflux triggers, not ingredients). */}
              {TAG_SECTIONS.map((section) => (
                <View
                  key={section.group}
                  style={styles.group}
                  // Where the food and drink tags start: a greyed SAVE MEAL scrolls here (#56).
                  onLayout={section.group === 'contents' ? (e) => (contentsYRef.current = e.nativeEvent.layout.y) : undefined}>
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
            // Greyed out for want of a meal type or the contents: a tap scrolls
            // to what's missing, so it always shows a result (CLAUDE.md Motion).
            onPressDisabled={
              when.missing && !saving
                ? () => scrollToY(0)
                : saveBlock !== null && showForm && !saving && !editBlocked
                  ? saveBlock === 'type'
                    ? () => scrollToY(typesYRef.current)
                    : scrollToContents
                  : undefined
            }
            accessibilityLabel={
              when.missing
                ? 'Save meal, choose a time first'
                : saveBlock === 'type'
                  ? 'Save meal, pick a meal type first'
                  : saveBlock === 'contents'
                    ? 'Save meal, tick what was in it first'
                    : 'Save meal'
            }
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
      <ConfirmDialog
        visible={pendingRemove !== null}
        title="Remove this favourite?"
        message="Meals you've already logged stay as they are."
        cancelLabel="Keep it"
        confirmLabel="Remove"
        onCancel={() => setPendingRemove(null)}
        onConfirm={confirmRemove}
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
  title: { ...typeScale.title },
  subtitle: { ...typeScale.body },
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
    ...typeScale.body,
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
