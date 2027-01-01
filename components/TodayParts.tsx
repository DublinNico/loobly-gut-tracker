// =============================================================================
// components/TodayParts.tsx: the parts of the Today screen (docs/REDESIGN.md)
// -----------------------------------------------------------------------------
//   TodayHeader   "Today"     (flame) 6 days   240 XP   (light/dark switch)
//   SpeechBubble  Gus says a full sentence about today
//   DailyGoals    "3 of 4", a key with a line per goal, and the ring
//   HabitChips    Cigarette · Vape · Drink                      <- placeholders
//
// PLACEHOLDERS (shown, but not working yet; no made-up numbers):
// - Cigarette, Vape and Drink are dimmed and can't be tapped until the
//   smoking/drinking stage (consumption_log). TalkBack says "not built yet".
// =============================================================================

import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { Card } from '@/components/Card';
import { DarkModeSwitch, SWITCH_WIDTH } from '@/components/DarkModeSwitch';
import { GoalRing } from '@/components/GoalRing';
import { TileIconView } from '@/components/TodayTile';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { APPEARANCE_NOT_SAVED } from '@/lib/appearance';
import { pillFontLimit } from '@/lib/statsBar';
import { streakLabel } from '@/lib/streak';
import type { GoalRow } from '@/lib/today';
import { edge, radii, screenEdge, spacing, touchTarget, type ColorName } from '@/theme';

// ---- The top line --------------------------------------------------------------

type TodayHeaderProps = {
  /** Days in a row with a log. null (here and below) = not known, shown as "–". */
  streak: number | null;
  /** All the XP earned so far. */
  xp: number | null;
};

const FLAME = 16;
/** What isn't text on the pills' line: the screen's edges, both pills' padding and lines, the flame, the gaps, the switch. */
const NOT_TEXT = 2 * screenEdge + 4 * (spacing.gap + edge.card) + FLAME + spacing.xs + 2 * spacing.sm + SWITCH_WIDTH;

/** The title, with streak and XP. On a narrow phone or with a large font they go under it. */
export function TodayHeader({ streak, xp }: TodayHeaderProps) {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const [notSaved, setNotSaved] = useState(false);
  const streakText = streak === null ? '–' : streakLabel(streak);
  const xpText = `${xp ?? '–'} XP`;
  // The same for both. adjustsFontSizeToFit is only a safety net: the size
  // already fits, but a cut-off number must never happen.
  const text = {
    weight: 'extraBold',
    variant: 'small',
    maxFontSizeMultiplier: pillFontLimit([streakText, xpText], width - NOT_TEXT),
    numberOfLines: 1,
    adjustsFontSizeToFit: true,
    style: styles.pillText,
  } as const;
  return (
    <View style={styles.header}>
      <AppText weight="black" variant="screen" accessibilityRole="header">
        Today
      </AppText>
      <View style={styles.pills} testID="stats-bar">
        <View style={styles.pill} accessible accessibilityLabel={`Streak, ${streak === null ? 'not loaded' : streakText}`}>
          <TileIconView icon="heartburn" color="goldIcon" size={FLAME} />
          <AppText {...text}>{streakText}</AppText>
        </View>
        <View style={styles.pill} accessible accessibilityLabel={`XP, ${xp ?? 'not loaded'}`}>
          <AppText {...text}>{xpText}</AppText>
        </View>
        <DarkModeSwitch onNotSaved={setNotSaved} />
      </View>
      {notSaved ? (
        <AppText color="brickText" accessibilityLiveRegion="polite">
          {APPEARANCE_NOT_SAVED}
        </AppText>
      ) : null}
    </View>
  );
}

// ---- Gus's speech bubble -------------------------------------------------------

/** A card beside Gus. The text is a full sentence. */
export function SpeechBubble({ text }: { text: string }) {
  const styles = useStyles();
  return (
    <Card style={styles.bubble}>
      <AppText weight="extraBold">{text}</AppText>
    </Card>
  );
}

// ---- Daily goals -------------------------------------------------------------------

/** Each goal's short name in the key, and its colour: the meaning of what it logs. */
const GOALS: Record<GoalRow['key'], { name: string; color: ColorName }> = {
  stool: { name: 'Stool', color: 'stoolIcon' },
  meals: { name: 'Meals', color: 'gold' },
  water: { name: 'Water', color: 'blue' },
  mood: { name: 'Mood', color: 'mint' },
};

/**
 * Daily goals. `onPressWater` makes the water line a button that opens the
 * water goal picker (#53); "Set your water goal" under it says so.
 */
export function DailyGoals({ rows, onPressWater }: { rows: GoalRow[]; onPressWater?: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const done = rows.filter((r) => r.done).length;
  return (
    <Card testID="daily-goals" style={styles.goals}>
      <View style={styles.goalsText}>
        <AppText variant="body" color="muted" accessibilityRole="header">
          Daily goals
        </AppText>
        <AppText weight="black" variant="headline">
          {done} of {rows.length}
        </AppText>
        <View style={styles.key}>
          {rows.map((r) => {
            const { name, color } = GOALS[r.key];
            const spoken = `${r.label}, ${r.value === null ? "couldn't load" : r.shown}${r.done ? ', done' : ''}`;
            const line = (
              <View style={styles.keyLine}>
                <View style={[styles.dot, { backgroundColor: colors[r.done ? color : 'track'] }]} />
                <AppText weight="extraBold" variant="small" color={r.done ? 'text' : 'muted'} style={styles.keyText}>
                  {name}{' '}
                  <AppText variant="small" color="muted">
                    {/* Water's amount is on its tile, so here it's only the name (or "–" if it can't be read). */}
                    {r.key === 'water' && r.value !== null ? null : r.shown}
                  </AppText>
                </AppText>
              </View>
            );
            return r.key === 'water' && onPressWater ? (
              <Pressable
                key={r.key}
                onPress={onPressWater}
                accessibilityRole="button"
                accessibilityLabel={spoken}
                accessibilityHint="Set your water goal"
                style={({ pressed }) => [styles.waterGoal, pressed && styles.pressed]}>
                {line}
                <AppText variant="label" color="muted" style={styles.setGoal}>
                  Set your water goal
                </AppText>
              </Pressable>
            ) : (
              <View key={r.key} accessible accessibilityLabel={spoken}>
                {line}
              </View>
            );
          })}
        </View>
      </View>
      <GoalRing parts={rows.map((r) => ({ key: r.key, done: r.done, color: GOALS[r.key].color }))} />
    </Card>
  );
}

// ---- Habit chips (PLACEHOLDERS) --------------------------------------------------

/** Cigarette, Vape and Drink: dimmed, not tappable, until their stage. */
export function HabitChips() {
  const styles = useStyles();
  const { colors } = useTheme();
  const line = { stroke: colors.text, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <View style={styles.habits}>
      <HabitChip label="Cigarette">
        <Rect x={2} y={13} width={17} height={5} rx={1.5} {...line} />
        <Path d="M14 13v5M20 4c-2 2 2 3 0 6" {...line} />
      </HabitChip>
      <HabitChip label="Vape">
        <Rect x={9} y={7} width={6} height={15} rx={2.5} {...line} />
        <Path d="M11 7V4h2v3M12 17h.01" {...line} />
      </HabitChip>
      <HabitChip label="Drink">
        <Path d="M6 6h10l-1 15H7zM16 9h2a2 2 0 0 1 0 6h-2.5" {...line} />
      </HabitChip>
    </View>
  );
}

function HabitChip({ label, children }: { label: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View
      style={styles.habit}
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${label}, not built yet`}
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

const DOT = 10;

const useStyles = makeStyles((colors) => ({
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm, rowGap: spacing.sm, marginBottom: spacing.sm },
  // Takes what's left of the line, its pills on the right.
  pills: { flexGrow: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: spacing.sm, maxWidth: '100%' },
  pill: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.gap,
    borderRadius: radii.pill,
    borderWidth: edge.card,
    borderColor: colors.cardEdge,
    backgroundColor: colors.card,
  },
  pillText: { flexShrink: 1 },
  bubble: { flex: 1, paddingVertical: spacing.md, paddingHorizontal: spacing.md },
  // A very large font puts the ring under the words.
  goals: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: spacing.gap },
  goalsText: { flexGrow: 1, flexShrink: 1, flexBasis: 120 },
  key: { gap: spacing.xs, marginTop: spacing.sm },
  keyLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  keyText: { flexShrink: 1 },
  dot: { width: DOT, height: DOT, borderRadius: radii.pill },
  waterGoal: { minHeight: touchTarget, justifyContent: 'center', borderRadius: radii.picture },
  setGoal: { marginLeft: DOT + spacing.sm, textDecorationLine: 'underline' },
  pressed: { backgroundColor: colors.roundButton },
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
    backgroundColor: colors.second,
    opacity: 0.5, // placeholder: dimmed
  },
}));
