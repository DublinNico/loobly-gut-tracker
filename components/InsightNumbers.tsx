// =============================================================================
// components/InsightNumbers.tsx: "Heartburn 2 days" and "Average sleep 7.2 hours"
// -----------------------------------------------------------------------------
// Stage 11b (FR-15 #19). Side by side under the chart, for the same week or month.
// Nothing logged says so: it's never shown as 0. With large text each has its own line.
// =============================================================================
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { useLanguage } from '@/hooks/useLanguage';
import { averageText } from '@/lib/insights/stoolChart';
import { NUMBERS_GAP, numbersStack } from '@/lib/layout';
import { screenEdge, spacing } from '@/theme';

type InsightNumbersProps = {
  /** Days with heartburn; null = no heartburn log at all. */
  heartburn: number | null;
  /** Hours a night; null = never answered. */
  sleep: number | null;
};

export function InsightNumbers({ heartburn, sleep }: InsightNumbersProps) {
  const { t } = useLanguage();
  const missing = t('circles.notLogged');
  const { width, fontScale } = useWindowDimensions();
  const facts = [
    { name: t('kinds.reflux'), value: heartburn === null ? missing : t('insights.days', { count: heartburn }) },
    // Rounded first, so 0.96 is "1 hour".
    { name: t('insights.sleep'), value: sleep === null ? missing : t('insights.hours', { count: Number(averageText(sleep)) }) },
  ];
  const stack = numbersStack(facts.map((f) => f.name), facts.map((f) => f.value), width - 2 * screenEdge, fontScale);
  return (
    <View style={stack ? styles.stack : styles.row} testID="insight-numbers">
      {facts.map(({ name, value }) => (
        <Fact key={name} name={name} value={value} stack={stack} />
      ))}
    </View>
  );
}

function Fact({ name, value, stack }: { name: string; value: string; stack: boolean }) {
  return (
    // One TalkBack stop: the name, then its number.
    <View style={stack ? undefined : styles.fact} accessible accessibilityLabel={`${name}, ${value}`}>
      <AppText color="muted">{name}</AppText>
      <AppText weight="black" variant="question">
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: NUMBERS_GAP },
  stack: { gap: spacing.sm },
  fact: { flex: 1 },
});
