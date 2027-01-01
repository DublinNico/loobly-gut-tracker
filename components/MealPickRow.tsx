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

import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { TextLink } from '@/components/TextLink';
import type { MealTemplate } from '@/db/queries';
import { favouriteDetail, logAgainLabel } from '@/lib/meal';
import { spacing } from '@/theme';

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
        <AppText weight="extraBold">
          {meal.name}
        </AppText>
        <AppText color="muted" variant="small">
          {favouriteDetail(meal.mealType, meal.tags)}
        </AppText>
        <TextLink
          label={secondary.label}
          size="sm"
          accessibilityLabel={secondary.accessibilityLabel}
          onPress={secondary.onPress}
          disabled={disabled}
          style={styles.link}
        />
      </View>
      <PillButton
        label="Log it"
        variant="second"
        onPress={onLog}
        disabled={disabled}
        accessibilityLabel={logAgainLabel(meal.name, meal.mealType, meal.tags)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.gap },
  text: { flex: 1, },
  link: { alignSelf: 'flex-start', paddingHorizontal: 0 }, // in line with the words above it
});
