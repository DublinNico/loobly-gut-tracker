// =============================================================================
// components/MealPickRow.tsx: one meal to log again on Log meal (Stage 5b)
// -----------------------------------------------------------------------------
// Used for both lists: "Your favourites" and "Recent meals".
//
//   Porridge & banana                [ Log it ]
//   Breakfast · Dairy, Fruit
//   Remove            (or "Save as favourite")
//
// "Log it" is the clear way to pick it (second style, so "Save meal" stays the
// screen's one solid button). The second action is a small link under the
// name, so the two can't be confused. Each is a separate button for TalkBack.
// =============================================================================

import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { PillButton } from '@/components/PillButton';
import type { MealTemplate } from '@/db/queries';
import { favouriteDetail, logAgainLabel } from '@/lib/meal';
import { spacing, touchTarget } from '@/theme';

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
    <Card shape="row" style={styles.row}>
      <View style={styles.text}>
        <AppText weight="extraBold">
          {meal.name}
        </AppText>
        <AppText color="muted" variant="small">
          {favouriteDetail(meal.mealType, meal.tags)}
        </AppText>
        <Pressable
          onPress={secondary.onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={secondary.accessibilityLabel}
          accessibilityState={{ disabled }}
          hitSlop={spacing.sm}
          style={styles.link}>
          <AppText variant="small" style={styles.linkText}>
            {secondary.label}
          </AppText>
        </Pressable>
      </View>
      <PillButton
        label="Log it"
        variant="second"
        onPress={onLog}
        disabled={disabled}
        accessibilityLabel={logAgainLabel(meal.name, meal.mealType, meal.tags)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, gap: spacing.xs },
  // The link is small to look at, but its tap area reaches the 44px target
  // (minHeight plus hitSlop).
  link: { alignSelf: 'flex-start', minHeight: touchTarget - spacing.md, justifyContent: 'center' },
  linkText: { textDecorationLine: 'underline' },
});
