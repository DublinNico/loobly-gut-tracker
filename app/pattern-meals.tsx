// =============================================================================
// app/pattern-meals.tsx: "See those meals", from Gus's pattern on Insights
// -----------------------------------------------------------------------------
// Stage 11b (part of FR-16 #20). The same coral top as Log meal, then a card for
// every meal with the pattern's tag in the days Gus looks at, newest first
// (components/MealCard.tsx). A tap on a card shows Edit and Delete, as on History.
// It reads again on focus, so an edited meal is right when you come back.
// =============================================================================
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { ColourTop } from '@/components/ColourTop';
import { DayLog, LoadError } from '@/components/DayLog';
import { LogBody, LogHeader } from '@/components/LogScreenParts';
import { Mascot } from '@/components/Mascot';
import { MealCard } from '@/components/MealCard';
import { Plate } from '@/components/MealPictures';
import { getMealsWithTag } from '@/db/db';
import type { SavedMeal } from '@/db/queries';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles } from '@/hooks/useTheme';
import { PATTERN_DAYS } from '@/lib/insights/pattern';
import { addDays } from '@/lib/localDay';
import { isMealTag, mealTagLabel } from '@/lib/meal';
import { oneParam } from '@/lib/params';
import { dayRange } from '@/lib/today';
import { screenEdge, spacing } from '@/theme';

const GUS = 104;
/** The plate's share of the width between the screen's edges, as on Log meal. */
const PLATE_SHARE = 0.48;

type State = { status: 'loading' | 'failed' } | { status: 'loaded'; today: string; meals: SavedMeal[] };

export default function PatternMealsScreen() {
  const { t } = useLanguage();
  const styles = useStyles();
  const db = useSQLiteContext();
  const { width } = useWindowDimensions();
  const param = oneParam(useLocalSearchParams<{ tag?: string | string[] }>().tag);
  const tag = param && isMealTag(param) ? param : null;
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const today = dayRange(new Date()).day;
      // A tag this version doesn't know has no meals.
      const meals = tag ? await getMealsWithTag(db, tag, addDays(today, 1 - PATTERN_DAYS), today) : [];
      setState({ status: 'loaded', today, meals });
    } catch {
      setState({ status: 'failed' });
    }
  }, [db, tag]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const meals = state.status === 'loaded' ? state.meals : [];
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <LogHeader
        title={tag ? t('pattern.mealsTitle', { tag: mealTagLabel(t, tag) }) : t('pattern.seeMeals')}
        closeLabel={t('pattern.mealsClose')}
        onClose={() => router.back()}
        color="topMeal"
      />
      <ScrollView>
        <ColourTop color="topMeal" style={styles.top}>
          <View style={styles.pictures} aria-hidden>
            <Plate width={(width - 2 * screenEdge) * PLATE_SHARE} />
            <Mascot mood="happy" size={GUS} />
          </View>
          {meals.length > 0 ? (
            <AppText weight="extraBold" variant="link">
              {t('pattern.mealsCount', { count: meals.length, days: PATTERN_DAYS })}
            </AppText>
          ) : null}
        </ColourTop>
        <LogBody>
          {state.status === 'failed' ? <LoadError text={t('pattern.mealsFailed')} onRetry={load} /> : null}
          {state.status === 'loaded' ? (
            <View style={styles.cards}>
              <DayLog
                list={{
                  status: 'loaded',
                  entries: meals.map((entry) => ({ kind: 'meal' as const, entry })),
                  mealsFailed: false,
                  refluxFailed: false,
                  checkInsFailed: false,
                }}
                whose="day"
                emptyText={t('pattern.mealsNone', { days: PATTERN_DAYS })}
                reload={load}
                renderItem={({ item, ...actions }) =>
                  item.kind === 'meal' ? <MealCard meal={item.entry} sharedTag={tag} today={state.today} {...actions} /> : null
                }
              />
            </View>
          ) : null}
        </LogBody>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.page },
  top: { paddingHorizontal: screenEdge },
  pictures: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: spacing.lg },
  cards: { gap: spacing.gap },
}));
