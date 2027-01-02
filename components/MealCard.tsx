// =============================================================================
// components/MealCard.tsx: one meal as a card, on "See those meals"
// -----------------------------------------------------------------------------
//    ____
//   | () |  Pizza                     (dots)
//   |____|  Lunch · Yesterday, 13:00
//           (Spicy) (Gluten)
//           Edit   Delete             after a tap
//
// The picture is the one from Log meal (sunrise, sun, moon, apple). The pills are
// the meal's other tags: every card here has the page's own tag, so it isn't
// repeated. TalkBack hears all of them, in one sentence.
// =============================================================================
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { MealPicture } from '@/components/MealPictures';
import { TextLink } from '@/components/TextLink';
import type { SavedMeal } from '@/db/queries';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { dayLabel } from '@/lib/calendar';
import { localDay } from '@/lib/localDay';
import { ROW_DOTS } from '@/lib/layout';
import { mealTagLabel, mealTypeLabel, type MealTag } from '@/lib/meal';
import { mealEntryText, timeLabel } from '@/lib/today';
import { radii, spacing } from '@/theme';

/** The square behind the picture. */
const TILE = 52;

type MealCardProps = {
  meal: SavedMeal;
  /** The tag every meal on the page has. */
  sharedTag: MealTag | null;
  today: string;
  onEdit: () => void;
  onDelete: () => void;
  /** True while a delete is running, so nothing can be tapped twice. */
  disabled: boolean;
};

export function MealCard({ meal, sharedTag, today, onEdit, onDelete, disabled }: MealCardProps) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const when = `${dayLabel(t, localDay(meal.loggedAt, meal.offsetMin), today)}, ${timeLabel(meal.loggedAt, meal.offsetMin)}`;
  const type = mealTypeLabel(t, meal.mealType);
  const { title, detail } = mealEntryText(t, meal);
  const spoken = [when, title, detail].filter(Boolean).join(', ');
  const others = meal.tags.filter((tag) => tag !== sharedTag);

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={t('entry.hint')}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.tile} aria-hidden>
          <MealPicture type={meal.mealType} />
        </View>
        <View style={styles.words}>
          <AppText weight="black" variant="link">
            {meal.description || type}
          </AppText>
          <AppText color="muted" variant="small">
            {meal.description ? `${type}\u00a0· ${when}` : when}
          </AppText>
          {others.length > 0 ? (
            <View style={styles.tags}>
              {others.map((tag) => (
                <View key={tag} style={styles.tag}>
                  <AppText weight="extraBold" variant="small">
                    {mealTagLabel(t, tag)}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
        </View>
        <Svg width={ROW_DOTS} height={ROW_DOTS} viewBox="0 0 24 24" aria-hidden>
          {[4, 12, 20].map((x) => (
            <Circle key={x} cx={x} cy={12} r={2.6} fill={colors.muted} />
          ))}
        </Svg>
      </Pressable>
      {open ? (
        <View style={styles.actions}>
          <TextLink label={t('entry.edit')} size="sm" onPress={onEdit} disabled={disabled} accessibilityLabel={t('entry.editSpoken', { entry: spoken })} />
          <TextLink label={t('common.delete')} size="sm" onPress={onDelete} disabled={disabled} accessibilityLabel={t('entry.deleteSpoken', { entry: spoken })} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { borderRadius: radii.field, backgroundColor: colors.quiet, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.gap, padding: spacing.gap },
  pressed: { backgroundColor: colors.track },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: radii.chip,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.topMeal,
  },
  words: { flex: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  tag: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radii.pill, backgroundColor: colors.page },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingLeft: TILE + spacing.gap, paddingBottom: spacing.xs },
}));
