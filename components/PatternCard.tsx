// =============================================================================
// components/PatternCard.tsx: "Gus spotted a pattern" on Insights
// -----------------------------------------------------------------------------
// Stage 11b (part of FR-16 #20). One comparison from the user's own logs
// (lib/insights/pattern.ts), or what Gus still needs. Plain facts with both counts:
// never a diagnosis, never what to eat. A coral area with a thinking Gus, as designed.
// =============================================================================
import { router } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Mascot } from '@/components/Mascot';
import { PillButton } from '@/components/PillButton';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles } from '@/hooks/useTheme';
import type { T } from '@/lib/i18n/translate';
import { PATTERN_DAYS, type Pattern, type PatternResult } from '@/lib/insights/pattern';
import { MIN_SAMPLE } from '@/lib/insights/triggers';
import { mealTagLabel } from '@/lib/meal';
import { screenEdge, spacing } from '@/theme';

/** Gus's whole box. The empty sides of it (GUS_SIDE each) don't take room from the words. */
const GUS = 148;
const GUS_SIDE = 18;
/** From this font size on, Gus goes under the words, so they keep the full width. */
const LARGE_TEXT = 1.3;

/** "You had heartburn after 4 of 6 meals tagged “Dairy”, and after 2 of your 15 other meals." O(1). */
function patternText(t: T, { outcome, tag, withTag, withoutTag }: Pattern): string {
  return t(`pattern.${outcome}`, {
    tag: mealTagLabel(t, tag),
    hits: withTag.hits,
    n: withTag.n,
    otherHits: withoutTag.hits,
    otherN: withoutTag.n,
  });
}

export function PatternCard({ result }: { result: PatternResult }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  const found = result.status === 'found';
  return (
    <View style={[styles.panel, fontScale >= LARGE_TEXT && styles.stacked]} testID="pattern-card">
      <View style={[styles.words, fontScale < LARGE_TEXT && styles.beside]}>
        <AppText weight="black" variant="question" accessibilityRole="header">
          {t(found ? 'pattern.title' : 'pattern.looking')}
        </AppText>
        <AppText weight="extraBold">
          {result.status === 'found'
            ? patternText(t, result.pattern)
            : t(result.status === 'none' ? 'pattern.none' : 'pattern.needMore', { days: PATTERN_DAYS, min: MIN_SAMPLE })}
        </AppText>
        {result.status === 'found' ? (
          <PillButton
            label={t('pattern.seeMeals')}
            variant="onColour"
            onPress={() => router.push({ pathname: '/pattern-meals', params: { tag: result.pattern.tag } })}
            style={styles.button}
          />
        ) : null}
      </View>
      <View style={styles.gus}>
        <Mascot mood="thinking" size={GUS} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  // A coloured area straight to both edges of the screen, as in assets/redesign-v2/insights.png.
  panel: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginHorizontal: -screenEdge,
    paddingHorizontal: screenEdge,
    paddingTop: spacing.lg,
    backgroundColor: colors.topMeal,
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  words: { gap: spacing.sm, paddingBottom: spacing.lg },
  beside: { flex: 1 },
  button: { alignSelf: 'flex-start', marginTop: spacing.sm },
  gus: { alignSelf: 'flex-end', marginHorizontal: -GUS_SIDE },
}));
