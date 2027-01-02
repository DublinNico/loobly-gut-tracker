// =============================================================================
// components/TodayParts.tsx: the parts of the Today screen (docs/REDESIGN.md)
// -----------------------------------------------------------------------------
//   TodayHeader   (flame) 6 days   (light/dark switch)   240 XP
//   HabitChips    Cigarette · Vape · Drink                      <- placeholders
//
// PLACEHOLDERS (shown, but not working yet; no made-up numbers):
// - Cigarette, Vape and Drink are dimmed and can't be tapped until the
//   smoking/drinking stage (consumption_log). TalkBack says "not built yet".
// =============================================================================

import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { DarkModeSwitch, SWITCH_WIDTH } from '@/components/DarkModeSwitch';
import { LogIcon } from '@/components/LogIcon';
import { useLanguage } from '@/hooks/useLanguage';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { pillFontLimit } from '@/lib/statsBar';
import { streakLabel } from '@/lib/streak';
import { radii, screenEdge, spacing, touchTarget } from '@/theme';

// ---- The top line --------------------------------------------------------------

type TodayHeaderProps = {
  /** Days in a row with a log. null (here and below) = not known, shown as "–". */
  streak: number | null;
  /** All the XP earned so far. */
  xp: number | null;
};

const FLAME = 18;
const PILL_PADDING = spacing.md;
/** What isn't text on the line: the screen's edges, both pills' padding, the flame, the gaps, the switch. */
const NOT_TEXT = 2 * screenEdge + 4 * PILL_PADDING + FLAME + spacing.xs + 2 * spacing.sm + SWITCH_WIDTH;

/** Streak, switch and XP on one line, on the coloured top. */
export function TodayHeader({ streak, xp }: TodayHeaderProps) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const { t } = useLanguage();
  const [notSaved, setNotSaved] = useState(false);
  const streakText = streak === null ? '–' : streakLabel(t, streak);
  const xpText = t('today.xp', { xp: xp ?? '–' });
  // The same for both. adjustsFontSizeToFit is only a safety net: the size
  // already fits, but a cut-off number must never happen.
  const text = {
    weight: 'black',
    variant: 'body',
    maxFontSizeMultiplier: pillFontLimit([streakText, xpText], width - NOT_TEXT),
    numberOfLines: 1,
    adjustsFontSizeToFit: true,
    style: styles.pillText,
  } as const;
  return (
    <View style={styles.header}>
      <View style={styles.pills} testID="stats-bar">
        <View style={styles.pill} accessible accessibilityLabel={streak === null ? t('streak.spokenNotLoaded') : t('streak.spoken', { days: streakText })}>
          <LogIcon icon="heartburn" color="topPillFlame" size={FLAME} />
          <AppText {...text}>{streakText}</AppText>
        </View>
        <DarkModeSwitch onNotSaved={setNotSaved} />
        <View style={styles.pill} accessible accessibilityLabel={xp === null ? t('today.xpNotLoaded') : t('today.xpSpoken', { xp })}>
          <AppText {...text}>{xpText}</AppText>
        </View>
      </View>
      {notSaved ? (
        // Brick is too faint on the coloured top, so the words sit on the page colour.
        <View style={styles.problem}>
          <AppText color="brickText" accessibilityLiveRegion="polite">
            {t('settings.notSaved')}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

// ---- Habit chips (PLACEHOLDERS) --------------------------------------------------

/** Cigarette, Vape and Drink: dimmed, not tappable, until their stage. */
export function HabitChips() {
  const { t } = useLanguage();
  const styles = useStyles();
  const { colors } = useTheme();
  const line = { stroke: colors.text, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <View style={styles.habits}>
      <HabitChip label={t('today.cigarette')}>
        <Rect x={2} y={13} width={17} height={5} rx={1.5} {...line} />
        <Path d="M14 13v5M20 4c-2 2 2 3 0 6" {...line} />
      </HabitChip>
      <HabitChip label={t('today.vape')}>
        <Rect x={9} y={7} width={6} height={15} rx={2.5} {...line} />
        <Path d="M11 7V4h2v3M12 17h.01" {...line} />
      </HabitChip>
      <HabitChip label={t('today.drink')}>
        <Path d="M6 6h10l-1 15H7zM16 9h2a2 2 0 0 1 0 6h-2.5" {...line} />
      </HabitChip>
    </View>
  );
}

function HabitChip({ label, children }: { label: string; children: React.ReactNode }) {
  const { t } = useLanguage();
  const styles = useStyles();
  return (
    <View
      style={styles.habit}
      accessible
      accessibilityRole="button"
      accessibilityLabel={t('today.notBuilt', { name: label })}
      accessibilityState={{ disabled: true }}>
      <Svg width={18} height={18} viewBox="0 0 24 24" aria-hidden>
        {children}
      </Svg>
      <AppText weight="extraBold" variant="small">
        {label}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  header: { alignSelf: 'stretch', gap: spacing.sm },
  pills: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  pill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: PILL_PADDING,
    borderRadius: radii.pill,
    backgroundColor: colors.topPill,
  },
  pillText: { flexShrink: 1 },
  problem: { padding: spacing.gap, borderRadius: radii.chip, backgroundColor: colors.page },
  habits: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  // As wide as its words, and a share of what's left: words are never broken.
  habit: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: touchTarget,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.quiet,
    opacity: 0.5, // placeholder: dimmed
  },
}));
