// =============================================================================
// components/TimelineItem.tsx: one entry in a day's log (Today, History)
// -----------------------------------------------------------------------------
// Shows the time, a drawing (Bristol type, a plate for a meal, a flame for
// heartburn, a face for a check-in), what it was and its details (symptoms, food tags or heartburn
// tags), with Edit and Delete (second style, so the screen's main
// button stays the main action).
//
// Red flags (blood or black stool; trouble swallowing or vomiting with
// heartburn) add a brick hazard triangle right after the entry's symptoms
// (or tags), no words on screen
// (the full GP card shows on Saved). TalkBack still hears "Worth a chat with
// your GP" / "Contact your GP soon" as part of the entry. It also marks an
// edit that adds a red flag (an edit goes back to the log, not to Saved).
// Never a diagnosis; no sound.
// =============================================================================

import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BristolIcon } from '@/components/BristolIcon';
import { Card } from '@/components/Card';
import { GP_CARD_TITLE } from '@/components/GpCard';
import { MoodFace } from '@/components/MoodOption';
import { PillButton } from '@/components/PillButton';
import { Flame } from '@/components/SeverityOption';
import Svg, { Circle, Path } from 'react-native-svg';

import type { DayEntry } from '@/db/db';
import { makeStyles, useTheme } from '@/hooks/useTheme';
import { hasRefluxRedFlag, REFLUX_GP_TITLE } from '@/lib/reflux';
import { hasRedFlag } from '@/lib/stool';
import { checkInEntryText, entryText, mealEntryText, refluxEntryText, timeLabel } from '@/lib/today';
import { radii, spacing } from '@/theme';

type TimelineItemProps = {
  item: DayEntry;
  onEdit: () => void;
  onDelete: () => void;
  /** True while a delete is running, so nothing can be tapped twice. */
  disabled?: boolean;
};

export function TimelineItem({ item, onEdit, onDelete, disabled = false }: TimelineItemProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { entry } = item;
  const time = timeLabel(entry.loggedAt, entry.offsetMin);
  const { title, detail } =
    item.kind === 'meal'
      ? mealEntryText(item.entry)
      : item.kind === 'reflux'
        ? refluxEntryText(item.entry)
        : item.kind === 'checkin'
          ? checkInEntryText(item.entry)
          : entryText(item.entry);
  // The warning for a red flag, or null.
  const warning =
    item.kind === 'stool' && hasRedFlag(item.entry.symptoms)
      ? GP_CARD_TITLE
      : item.kind === 'reflux' && item.entry.severity > 0 && hasRefluxRedFlag(item.entry.tags)
        ? REFLUX_GP_TITLE
        : null;
  // What TalkBack reads for the row, and the end of each button's label, so
  // "Edit" says WHICH entry it edits.
  const spoken = `${time}, ${title}${detail ? `, ${detail}` : ''}${warning ? `. ${warning}` : ''}`;

  return (
    <Card shape="row">
      <View style={styles.row} accessible accessibilityLabel={spoken}>
        {item.kind === 'meal' ? (
          <MealIcon />
        ) : item.kind === 'reflux' ? (
          // A gold flame for an episode; a pale one for "No heartburn".
          <View aria-hidden style={styles.icon}>
            <Flame color={item.entry.severity > 0 ? colors.heartburnIcon : colors.track} size={34} />
          </View>
        ) : item.kind === 'checkin' ? (
          <View aria-hidden style={styles.icon}>
            <MoodFace mood={item.entry.mood} size={34} />
          </View>
        ) : item.entry.bristolType !== null ? (
          <BristolIcon type={item.entry.bristolType} size={ICON_WIDTH} />
        ) : (
          // "Nothing passed" has no drawing: an empty, dashed spot keeps rows lined up.
          <View style={styles.noIcon} />
        )}
        <View style={styles.text}>
          {/* Timestamps use the small step (CLAUDE.md type scale). */}
          <AppText weight="bold" color="muted" variant="small">
            {time}
          </AppText>
          <AppText weight="extraBold">{title}</AppText>
          {/* The symptoms (or tags), with the hazard triangle right after them on a red flag. */}
          {detail || warning ? (
            <View style={styles.detailRow}>
              {detail ? (
                <AppText color="muted" style={styles.detailText}>
                  {detail}
                </AppText>
              ) : null}
              {warning ? (
                <View testID="gp-warning">
                  <WarningIcon />
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.actions}>
        <PillButton
          label="Edit"
          variant="second"
          onPress={onEdit}
          disabled={disabled}
          accessibilityLabel={`Edit ${spoken}`}
          style={styles.action}
        />
        <PillButton
          label="Delete"
          variant="second"
          onPress={onDelete}
          disabled={disabled}
          accessibilityLabel={`Delete ${spoken}`}
          style={styles.action}
        />
      </View>
    </Card>
  );
}

/** A brick hazard triangle with "!". TalkBack gets the words from the entry's label. */
function WarningIcon() {
  const { colors } = useTheme();
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" aria-hidden>
      <Path d="M12 3L2 21h20z" fill={colors.brick} stroke={colors.brick} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M12 10v5M12 18h.01" stroke={colors.onBrick} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

/** A simple plate with a fork, in gold (the food colour). Decorative. */
function MealIcon() {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View aria-hidden style={styles.icon}>
      <Svg width={34} height={34} viewBox="0 0 24 24" fill="none">
        <Circle cx={14} cy={12} r={7.5} stroke={colors.goldIcon} strokeWidth={2.4} />
        <Path d="M4 4v6M2.5 4v4.5a1.5 1.5 0 0 0 3 0V4M4 10v10" stroke={colors.goldIcon} strokeWidth={1.8} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

const ICON_WIDTH = 56;

const useStyles = makeStyles((colors) => ({
  icon: { width: ICON_WIDTH, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.gap },
  noIcon: {
    width: ICON_WIDTH,
    height: 35, // as high as a stool drawing this wide
    borderRadius: radii.picture,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.muted,
  },
  text: { flex: 1, gap: spacing.xxs },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: { flex: 1 },
  detailRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  detailText: { flexShrink: 1 },
}));
