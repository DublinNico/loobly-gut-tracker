// =============================================================================
// components/MealPickRow.tsx: one meal to log again on Log meal (Stage 5b)
// -----------------------------------------------------------------------------
// Used for both lists: "Your favourites" and "Recent meals".
//
//   Porridge & banana                [ LOG IT ]
//   Breakfast · 2 tags
//   Remove            (or "Save as favourite")
//
// LOG IT is the clear way to pick it (outline, so SAVE MEAL stays the
// screen's one solid button). The second action is a small link under the
// name, so the two can't be confused. Each is a separate button for TalkBack.
// =============================================================================

import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChunkyButton } from '@/components/ChunkyButton';
import type { MealTemplate } from '@/db/queries';
import { favouriteDetail, MEAL_TYPE_LABEL } from '@/lib/meal';
import { colors, radii, spacing, touchTarget } from '@/theme';

type MealPickRowProps = {
  meal: MealTemplate;
  /** Log this meal again now. */
  onLog: () => void;
  /** The small second action: "Remove" for a favourite, "Save as favourite" for a recent meal. */
  secondary: { label: string; accessibilityLabel: string; onPress: () => void };
  /** True while something is saving, so a second tap can't log twice. */
  disabled?: boolean;
};

export function MealPickRow({ meal, onLog, secondary, disabled = false }: MealPickRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <AppText weight="black" numberOfLines={2}>
          {meal.name}
        </AppText>
        <AppText color="muted" numberOfLines={1}>
          {favouriteDetail(meal.mealType, meal.tags.length)}
        </AppText>
        <Pressable
          onPress={secondary.onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={secondary.accessibilityLabel}
          accessibilityState={{ disabled }}
          hitSlop={spacing.sm}
          style={styles.link}>
          <AppText color="terracottaText" style={styles.linkText}>
            {secondary.label}
          </AppText>
        </Pressable>
      </View>
      <ChunkyButton
        label="LOG IT"
        variant="outline"
        onPress={onLog}
        disabled={disabled}
        accessibilityLabel={`Log ${meal.name} again, as ${MEAL_TYPE_LABEL[meal.mealType]}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radii.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  text: { flex: 1, gap: 2 },
  // The link is small to look at, but its tap area reaches the 44px target
  // (minHeight plus hitSlop).
  link: { alignSelf: 'flex-start', minHeight: touchTarget - spacing.md, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
});
