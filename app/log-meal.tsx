// =============================================================================
// app/log-meal.tsx: the Log meal modal (Stage 5 and 5b, FR-02 #6)
// -----------------------------------------------------------------------------
// Layout (docs/REDESIGN.md, Log meal):
//   top     "What did you eat?" + X (close, saves nothing)              <- pinned
//   coral   a plate and Gus · which meal it was (pick one)              <- scrolls
//   middle  your favourites · recent meals (Stage 5b, below) ·
//           description (optional) · what was in it (food and drink) ·
//           anything else about it                                      <- scrolls
//   footer  Save meal                                                   <- pinned
//
// Route params, same as Log stool:
//   undoneId=<id>  Opened by Undo on Saved: pre-fill with that undone meal.
//   day=<YYYY-MM-DD>  "+ Add to this day" in History: a new log for that day,
//                  once its time is chosen (hooks/useEntryTime.ts). Undo on
//                  Saved also sends time=<HH:MM>.
//   editId=<id>    Opened by Edit on Today or in History: load that live meal; Save meal
//                  updates it (same time) and goes back there.
//
// Leaving with unsaved choices asks "Discard this log?" first (the same rules
// as Log stool: leaveDecision in lib/stool.ts).
//
// Logging a past meal again (Stage 5b, FR-02 Scenario 2), new logs only:
//   - "Your favourites" then "Recent meals" sit at the top (most-used first),
//     up to 3 each. Log it logs that meal straight away and opens Saved,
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
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { ColourTop } from '@/components/ColourTop';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { LoadError } from '@/components/DayLog';
import { LogBody, LogFooter, LogHeader, Section, useLogPictureHeight } from '@/components/LogScreenParts';
import { ASPECT, Mascot } from '@/components/Mascot';
import { PillButton } from '@/components/PillButton';
import { MealPickRow } from '@/components/MealPickRow';
import { MealOption, Plate } from '@/components/MealPictures';
import { PictureRow } from '@/components/PictureTile';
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
import { useLanguage } from '@/hooks/useLanguage';
import type { TextKey } from '@/lib/i18n/translate';
import {
  EMPTY_MEAL_FORM,
  hasContentTag,
  hasUnsavedMealChoices,
  MAX_DESCRIPTION,
  mealSaveBlock,
  mealTagLabel,
  mealTypeLabel,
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
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { fonts, radii, rowHeight, screenEdge, spacing, typeScale } from '@/theme';

/** The two groups of tags, in screen order. */
const TAG_GROUPS: readonly MealTagGroup[] = ['contents', 'about'];

/** Gus's height at most, and what the rest of the screen needs. */
const PICTURE = { max: 150, rest: 590 };
/** "Breakfast" or "Bricfeasta" under its tile, at the normal font size. */
const WIDEST_MEAL = 72;

/** A saved meal's choices as a form. */
const formOf = (m: SavedMeal): MealForm => ({
  mealType: m.mealType,
  tags: new Set(m.tags),
  description: m.description ?? '',
});

export default function LogMealScreen() {
  const { t } = useLanguage();
  const styles = useStyles();
  const { colors } = useTheme();
  const db = useSQLiteContext();
  const { width } = useWindowDimensions();
  const pictureHeight = useLogPictureHeight(PICTURE);
  const params = useLocalSearchParams<Record<'undoneId' | 'editId' | 'day' | 'time', string | string[] | undefined>>();
  const undoneId = oneParam(params.undoneId);
  const editId = oneParam(params.editId);
  const when = useEntryTime(params); // now, or a day and time (History's "+ Add to this day")

  const [form, setForm] = useState<MealForm>(EMPTY_MEAL_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<TextKey | null>(null);
  const savingRef = useRef(false); // instant double-tap guard
  const touchedRef = useRef(false); // a late pre-fill must not overwrite taps
  // A greyed Save meal (no contents ticked) scrolls to the food and drink tags (#56).
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const contentsYRef = useRef(0);
  const bodyYRef = useRef(0); // where the form under the coloured top starts
  const reduceMotion = useReduceMotion(); // Reduce Motion: jump there, don't glide

  /** Scroll to y: glides, or jumps straight there with Reduce Motion. */
  function scrollToY(y: number) {
    scrollRef.current?.scrollTo({ y, animated: !reduceMotion });
  }
  /** Scroll so the food and drink tags are in view. */
  function scrollToContents() {
    scrollToY(bodyYRef.current + contentsYRef.current);
  }

  /**
   * A favourite or recent meal saved before #56 with no food/drink tag: Log it
   * can't save it as it is, so it fills the form (type, tags, name) and
   * scrolls to the tags; the user ticks what was in it and taps Save meal.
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
   * like Save meal and Log it: the phone's database runs one all-or-nothing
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
   * Log it: log a favourite or a recent meal (now, or at the chosen time), then open Saved (whose
   * Undo catches mistakes). `log` returns null if it was removed meanwhile.
   */
  async function logPick(log: () => Promise<string | null>, goneMessage: TextKey) {
    if (savingRef.current) return; // double tap, or a Save meal already running
    if (when.missing) {
      when.ask();
      scrollToY(bodyYRef.current);
      return;
    }
    if (!when.stillPast()) {
      scrollToY(bodyYRef.current);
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
      setError('common.saveFailed');
    }
  }

  /** "Save as favourite" on a recent meal: it moves up into Your favourites. */
  async function saveRecentAsFavourite(meal: RecentMeal) {
    await whileLocked(async () => {
      try {
        if (!(await favouriteFromMeal(db, meal.id))) setError('logMeal.mealGoneFavourite');
      } catch {
        setError('logMeal.favouriteFailed');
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
        setError('logMeal.removeFailed');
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
      scrollToY(bodyYRef.current);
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
      setError('common.saveFailed');
    }
  }

  const editBlocked = editId !== null && edit.status !== 'ready';
  // In edit mode the form only appears once the meal is loaded, so nothing
  // typed during loading can be overwritten by the loaded meal.
  const showForm = editId === null || edit.status === 'ready';
  // Save meal needs a meal type AND a food/drink tag or "None of these" (#56);
  // a description or "Large meal" alone isn't enough.
  const saveBlock = mealSaveBlock(form);
  const canSave = saveBlock === null && !when.missing && !saving && !editBlocked;
  const hasDescription = form.description.trim() !== '';
  const favList = favs.status === 'loaded' ? favs.list : [];
  const recentList = favs.status === 'loaded' ? favs.recent : [];
  const hasPicks = !editId && (favList.length > 0 || recentList.length > 0);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      {/* iOS: lift the content above the keyboard. Android resizes the window itself. */}
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <LogHeader color="topMeal" title={t(editId ? 'logMeal.titleEdit' : 'logMeal.title')} onClose={() => router.back()} />

        <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled">
          {/* Group 1: which meal it was, pick one. */}
          {showForm ? (
            <ColourTop color="topMeal">
              <View style={styles.pictures} aria-hidden>
                <Plate width={Math.min(pictureHeight * 1.4, (width - 2 * screenEdge) * 0.54)} />
                <Mascot mood="happy" size={pictureHeight / ASPECT} />
              </View>
              <PictureRow label={t('logMeal.group')} count={MEAL_TYPES.length} wordWidth={WIDEST_MEAL}>
                {(tile) =>
                  MEAL_TYPES.map((type) => (
                    <MealOption
                      key={type}
                      type={type}
                      width={tile}
                      selected={form.mealType === type}
                      onSelect={(mealType) => changeForm((f) => ({ ...f, mealType }))}
                    />
                  ))
                }
              </PictureRow>
            </ColourTop>
          ) : null}

          <LogBody onLayout={(e) => (bodyYRef.current = e.nativeEvent.layout.y)}>
            {editId && edit.status === 'loading' ? <AppText color="muted">{t('logMeal.loading')}</AppText> : null}
            {editId && edit.status === 'missing' ? (
              <AppText color="brickText">{t('logMeal.deleted')}</AppText>
            ) : null}
            {editId && edit.status === 'failed' ? <LoadError text={t('logMeal.loadFailed')} onRetry={retryEdit} /> : null}
            {prefillFailed ? <LoadError text={t('common.prefillFailed')} onRetry={retryPrefill} /> : null}

            <TimeField when={when} />

            {/* Past meals first: the quickest way to log (new logs only). */}
            {!editId && favList.length > 0 ? (
              <Section title={t('logMeal.favourites')}>
                {favList.map((f) => (
                  <MealPickRow
                    key={f.id}
                    meal={f}
                    disabled={saving}
                    onLog={() =>
                      hasContentTag(f.tags)
                        ? logPick(() => logFavourite(db, f.id, when.moment()), 'logMeal.favouriteGone')
                        : fillFromPick(f)
                    }
                    secondary={{
                      label: t('logMeal.remove'),
                      // The type is in the label: two favourites can share a name.
                      accessibilityLabel: t('logMeal.removeSpoken', { name: f.name, type: mealTypeLabel(t, f.mealType) }),
                      onPress: () => setPendingRemove(f),
                    }}
                  />
                ))}
              </Section>
            ) : null}
            {!editId && recentList.length > 0 ? (
              <Section title={t('logMeal.recent')}>
                {recentList.map((m) => (
                  <MealPickRow
                    key={m.id}
                    meal={m}
                    disabled={saving}
                    onLog={() =>
                      hasContentTag(m.tags)
                        ? logPick(() => logMealAgain(db, m.id, when.moment()), 'logMeal.mealGone')
                        : fillFromPick(m)
                    }
                    secondary={{
                      label: t('logMeal.saveAsFavourite'),
                      accessibilityLabel: t('logMeal.saveAsFavouriteSpoken', { name: m.name, type: mealTypeLabel(t, m.mealType) }),
                      onPress: () => saveRecentAsFavourite(m),
                    }}
                  />
                ))}
              </Section>
            ) : null}
            {!editId && favs.status === 'failed' ? <LoadError text={t('logMeal.pastFailed')} onRetry={() => reloadFavourites({ showLoading: true })} /> : null}
            {hasPicks && showForm ? (
              <AppText weight="black" variant="heading" accessibilityRole="header">
                {t('logMeal.newMeal')}
              </AppText>
            ) : null}

            {showForm ? (
              <>
                {/* An optional short description. */}
                <TextInput
                  value={form.description}
                  onChangeText={(text) => changeForm((f) => ({ ...f, description: text }))}
                  placeholder={t('logMeal.describe')}
                  placeholderTextColor={colors.muted}
                  maxLength={MAX_DESCRIPTION}
                  accessibilityLabel={t('logMeal.describe')}
                  style={styles.input}
                />

                {/* Save as a favourite: needs a description, which becomes its name. */}
                {!editId ? (
                  hasDescription ? (
                    <View style={styles.chips}>
                      <Chip
                        label={t('logMeal.saveAsFavouriteToo')}
                        selected={saveAsFavourite}
                        onToggle={setSaveAsFavourite}
                      />
                    </View>
                  ) : (
                    <AppText color="muted">{t('logMeal.favouriteHint')}</AppText>
                  )
                ) : null}

                {/* Groups 2 and 3: tags, tick any. Food and drink first, then facts
                    about the meal itself (they're reflux triggers, not ingredients). */}
                {TAG_GROUPS.map((group) => (
                  <Section
                    key={group}
                    title={t(`logMeal.${group}`)}
                    // Where the food and drink tags start: a greyed Save meal scrolls here (#56).
                    onLayout={group === 'contents' ? (e) => (contentsYRef.current = e.nativeEvent.layout.y) : undefined}>
                    <View style={styles.chips}>
                      {tagsInGroup(group).map(({ key }) => (
                        <Chip
                          key={key}
                          label={mealTagLabel(t, key)}
                          selected={form.tags.has(key)}
                          onToggle={(on) => changeForm((f) => toggleTag(f, key, on))}
                        />
                      ))}
                    </View>
                  </Section>
                ))}
              </>
            ) : null}
          </LogBody>
        </ScrollView>

        {/* Pinned footer: outside the ScrollView, so always on screen. */}
        <LogFooter error={error}>
          <PillButton
            label={t('logMeal.save')}
            size="lg"
            onPress={save}
            disabled={!canSave}
            // Greyed out for want of a meal type or the contents: a tap scrolls
            // to what's missing, so it always shows a result (CLAUDE.md Motion).
            onPressDisabled={
              when.missing && !saving
                ? () => scrollToY(bodyYRef.current)
                : saveBlock !== null && showForm && !saving && !editBlocked
                  ? saveBlock === 'type'
                    ? () => scrollToY(0)
                    : scrollToContents
                  : undefined
            }
            accessibilityLabel={
              when.missing
                ? t('logMeal.saveTimeFirst')
                : saveBlock === 'type'
                  ? t('logMeal.saveTypeFirst')
                  : saveBlock === 'contents'
                    ? t('logMeal.saveContentsFirst')
                    : t('logMeal.save')
            }
          />
        </LogFooter>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={pendingLeave !== null}
        title={t('common.discardTitle')}
        message={t('common.discardMessage')}
        cancelLabel={t('common.keepEditing')}
        confirmLabel={t('common.discard')}
        onCancel={() => setPendingLeave(null)}
        onConfirm={discard}
      />
      <ConfirmDialog
        visible={pendingRemove !== null}
        title={t('logMeal.removeTitle')}
        message={t('logMeal.removeMessage')}
        cancelLabel={t('common.keepIt')}
        confirmLabel={t('logMeal.remove')}
        onCancel={() => setPendingRemove(null)}
        onConfirm={confirmRemove}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  flex: { flex: 1 },
  pictures: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: spacing.lg, paddingHorizontal: screenEdge },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  input: {
    minHeight: rowHeight,
    borderRadius: radii.field,
    backgroundColor: colors.quiet,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.bold,
    ...typeScale.body,
    color: colors.text,
  },
}));
