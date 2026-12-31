// =============================================================================
// components/TodayParts.tsx: the parts of the Today screen (wireframe Main.png)
// -----------------------------------------------------------------------------
//   StatsBar      (flame) 5    (star) 240 XP    (drop) 1.2 L    <- top bar
//   SpeechBubble  Gus says a full sentence about today
//   DailyGoals    "Daily goals  2 of 4" with a bar per goal
//   HabitChips    Cigarette · Vape · Drink                      <- placeholders
//
// PLACEHOLDERS (shown, but not working yet; no made-up numbers):
// - Cigarette, Vape and Drink are dimmed and can't be tapped until the
//   smoking/drinking stage (consumption_log). TalkBack says "not built yet".
// =============================================================================

import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { ProgressBar } from '@/components/ProgressBar';
import { fitStatsBar } from '@/lib/statsBar';
import { streakLabel } from '@/lib/streak';
import type { GoalRow } from '@/lib/today';
import { formatWater } from '@/lib/water';
import { colors, radii, spacing, touchTarget, type ColorName } from '@/theme';

// ---- Stats bar ---------------------------------------------------------------

/** Today's water as the stats bar shows it, the same as the tile: 1200 -> "1.2 L", 250 -> "250 ml". */
function statsWater(ml: number | null): string {
  return ml === null ? '–' : formatWater(ml);
}

type StatsBarProps = {
  /** Days in a row with a log. null (here and below) = not known, shown as "–". */
  streak: number | null;
  /** All the XP earned so far. */
  xp: number | null;
  waterMl: number | null;
};

/** The bar's width that isn't text: Today's side edges, three icons with their gaps, and a gap between items. */
const STATS_ICON = 24;
const STATS_NOT_TEXT = 2 * (spacing.md + spacing.xs) + 3 * (STATS_ICON + spacing.xs) + 2 * spacing.sm;

/** Streak, XP and water: always on one line and one size, whatever the font size (lib/statsBar.ts). */
export function StatsBar({ streak, xp, waterMl }: StatsBarProps) {
  const { width, fontScale } = useWindowDimensions();
  const streakText = String(streak ?? '–');
  const xpText = `${xp ?? '–'} XP`;
  const waterText = statsWater(waterMl);
  const fit = fitStatsBar([streakText, xpText, waterText], width - STATS_NOT_TEXT, fontScale);
  // The same for all three. adjustsFontSizeToFit is only a safety net: the
  // size already fits, but a cut-off number must never happen.
  const text = {
    weight: 'black',
    variant: fit.variant,
    maxFontSizeMultiplier: fit.maxFontSizeMultiplier,
    numberOfLines: 1,
    adjustsFontSizeToFit: true,
    style: styles.statText,
  } as const;
  // Equal sides put XP exactly in the middle.
  const side = fit.centred ? styles.statSide : null;
  return (
    <View style={styles.stats} testID="stats-bar">
      <View
        style={[styles.stat, side]}
        accessible
        accessibilityLabel={`Streak, ${streak === null ? 'not loaded' : streakLabel(streak)}`}>
        <Svg width={STATS_ICON} height={STATS_ICON} viewBox="0 0 24 24" aria-hidden>
          <Path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" fill={colors.terracotta} />
          <Path d="M12 13c1 2 3 3 3 5a3 3 0 0 1-6 0c0-2 2-3 3-5z" fill={colors.mustardTint} />
        </Svg>
        <AppText {...text} color="terracottaText">
          {streakText}
        </AppText>
      </View>
      <View style={styles.stat} accessible accessibilityLabel={`XP, ${xp ?? 'not loaded'}`}>
        <Svg width={STATS_ICON} height={STATS_ICON} viewBox="0 0 24 24" aria-hidden>
          <Path d="M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill={colors.berry} />
        </Svg>
        <AppText {...text} color="berryText">
          {xpText}
        </AppText>
      </View>
      <View
        style={[styles.stat, side, styles.statRight]}
        accessible
        accessibilityLabel={`Water today, ${waterMl === null ? 'not loaded' : formatWater(waterMl)}`}>
        <Svg width={STATS_ICON} height={STATS_ICON} viewBox="0 0 24 24" aria-hidden>
          <Path d="M12 2s7 8 7 13a7 7 0 0 1-14 0c0-5 7-13 7-13z" fill={colors.tealLight} />
        </Svg>
        <AppText {...text} color="tealShadow">
          {waterText}
        </AppText>
      </View>
    </View>
  );
}

// ---- Gus's speech bubble -------------------------------------------------------

/** A white rounded bubble beside Gus. The text is a full sentence. */
export function SpeechBubble({ text }: { text: string }) {
  return (
    <View style={styles.bubble}>
      <AppText weight="extraBold">{text}</AppText>
    </View>
  );
}

// ---- Daily goals -------------------------------------------------------------------

/** Each goal's colour: the colour of what it logs. */
const GOAL_COLOR: Record<GoalRow['key'], ColorName> = {
  stool: 'oliveLight',
  meals: 'terracotta',
  water: 'teal',
  mood: 'berry',
};

/**
 * Daily goals. `onPressWater` makes the water row a button that opens the
 * water goal picker (#53); a teal "Set your water goal" line says so.
 */
export function DailyGoals({ rows, onPressWater }: { rows: GoalRow[]; onPressWater?: () => void }) {
  const done = rows.filter((r) => r.done).length;
  return (
    <View style={styles.goals} testID="daily-goals">
      <View style={styles.goalsHead}>
        <AppText weight="black" variant="title" accessibilityRole="header">
          Daily goals
        </AppText>
        <AppText weight="extraBold" color="muted">
          {done} of {rows.length}
        </AppText>
      </View>
      {rows.map((r) => {
        const editable = r.key === 'water' && onPressWater !== undefined;
        const content = (
          <>
            <GoalCheck done={r.done} color={GOAL_COLOR[r.key]} />
            <View style={styles.goalBody}>
              <View style={styles.goalText}>
                <AppText weight="extraBold" style={styles.goalLabel}>
                  {r.label}
                </AppText>
                <AppText weight="extraBold" color="muted">
                  {r.shown}
                </AppText>
              </View>
              <ProgressBar
                value={r.value}
                max={r.max}
                color={GOAL_COLOR[r.key]}
                accessibilityLabel={`${r.label}, ${r.value === null ? "couldn't load" : r.shown}${r.done ? ', done' : ''}`}
              />
              {/* Says plainly that the goal can be set (the whole row is the button). */}
              {editable ? (
                <View style={styles.setGoal}>
                  <PencilIcon />
                  <AppText weight="extraBold" variant="small" color="tealShadow">
                    Set your water goal
                  </AppText>
                </View>
              ) : null}
            </View>
          </>
        );
        return editable ? (
          <Pressable
            key={r.key}
            onPress={onPressWater}
            accessibilityRole="button"
            accessibilityLabel={`${r.label}, ${r.value === null ? "couldn't load" : r.shown}${r.done ? ', done' : ''}`}
            accessibilityHint="Set your water goal"
            style={({ pressed }) => [styles.goalRow, pressed && styles.goalRowPressed]}>
            {content}
          </Pressable>
        ) : (
          <View key={r.key} style={styles.goalRow}>
            {content}
          </View>
        );
      })}
    </View>
  );
}

/** A small teal pencil before "Set your water goal". Decoration only. */
function PencilIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" aria-hidden>
      <Path
        d="M4 20h4l10.5-10.5a2.8 2.8 0 0 0-4-4L4 16v4z"
        stroke={colors.tealShadow}
        strokeWidth={2.2}
        fill="none"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** The round tick on the left: filled in the goal's colour when done, an empty ring when not. */
function GoalCheck({ done, color }: { done: boolean; color: ColorName }) {
  return (
    <Svg width={32} height={32} viewBox="0 0 32 32" aria-hidden>
      {done ? (
        <>
          <Circle cx={16} cy={16} r={15} fill={colors[color]} />
          <Path
            d="M9.5 16.5l4.5 4.5 8.5-9"
            stroke={colors.white}
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <Circle cx={16} cy={16} r={13.5} stroke={colors.border} strokeWidth={3} fill="none" />
      )}
    </Svg>
  );
}

// ---- Habit chips (PLACEHOLDERS) --------------------------------------------------

/** Cigarette, Vape and Drink: dimmed, not tappable, until their stage. */
export function HabitChips() {
  return (
    <View style={styles.chips}>
      <HabitChip label="Cigarette">
        <Rect x={2} y={13} width={17} height={5} rx={1.5} fill={colors.track} stroke={colors.muted} strokeWidth={1.8} />
        <Rect x={14} y={13} width={5} height={5} rx={1} fill={colors.terracotta} />
        <Path d="M20 4c-2 2 2 3 0 6" stroke={colors.muted} strokeWidth={1.8} fill="none" strokeLinecap="round" />
      </HabitChip>
      <HabitChip label="Vape">
        <Rect
          x={9}
          y={7}
          width={6}
          height={15}
          rx={2.5}
          fill={colors.tealTint}
          stroke={colors.teal}
          strokeWidth={1.8}
        />
        <Path d="M11 7V4h2v3" stroke={colors.teal} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        <Circle cx={12} cy={17} r={1.3} fill={colors.teal} />
      </HabitChip>
      <HabitChip label="Drink">
        <Path
          d="M6 6h10l-1 15H7z"
          fill={colors.mustardTint}
          stroke={colors.mustardShadow}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        <Path
          d="M16 9h2a2 2 0 0 1 0 6h-2.5"
          stroke={colors.mustardShadow}
          strokeWidth={1.8}
          fill="none"
          strokeLinecap="round"
        />
      </HabitChip>
    </View>
  );
}

function HabitChip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View
      style={styles.chip}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${label}, not built yet`}
      accessibilityState={{ disabled: true }}>
      <Svg width={24} height={24} viewBox="0 0 24 24" aria-hidden>
        {children}
      </Svg>
      <AppText weight="black" variant="small" style={styles.chipLabel}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: {
    flexDirection: 'row',
    columnGap: spacing.sm,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: spacing.sm + spacing.xs,
    borderBottomWidth: 2,
    borderColor: colors.track,
  },
  stat: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: touchTarget, flexShrink: 1 },
  statSide: { flexGrow: 1, flexBasis: 0 },
  statRight: { justifyContent: 'flex-end' },
  statText: { flexShrink: 1 },
  bubble: {
    flex: 1,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  goals: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 2,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  goalsHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap' },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + spacing.xs },
  // The tappable water row: at least 44 dp tall, and a tint while pressed.
  goalRowPressed: { backgroundColor: colors.tealTint, borderRadius: radii.sm },
  setGoal: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  goalBody: { flex: 1, gap: spacing.xs },
  // If the name and the number don't fit on one line (big font sizes), the
  // number moves under the name instead of squashing it.
  goalText: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.sm },
  goalLabel: { flexShrink: 1 },
  // Like the tiles: a minimum width, and wrap rather than squash.
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + spacing.xs },
  chip: {
    flexGrow: 1,
    flexBasis: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: touchTarget + spacing.md - 2, // 58, as in the wireframe
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderRadius: radii.lg,
    opacity: 0.5, // placeholder: dimmed
  },
  chipLabel: { flexShrink: 1 },
});
