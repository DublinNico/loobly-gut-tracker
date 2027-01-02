// =============================================================================
// components/TimelineItem.tsx: one entry in a day's log (Today, History)
// -----------------------------------------------------------------------------
//   (picture)  Smooth and soft          08:10  (dots)
//              Type 4 · Healthy · Urgent
//              Edit   Delete                         <- after a tap on the row
// A plain row, no box round it. The whole row is the button that shows Edit and
// Delete; the dots say there's more. TalkBack hears "Edit or delete" as the hint.
//
// Red flags (blood or black stool; trouble swallowing or vomiting with
// heartburn) add a brick hazard triangle beside the symptoms (or tags), always
// showing, no words on screen (the full GP card shows on Saved). TalkBack still hears "Worth a chat with
// your GP" / "Contact your GP soon" as part of the entry. It also marks an
// edit that adds a red flag (an edit goes back to the log, not to Saved).
// Never a diagnosis; no sound.
// =============================================================================

import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { AppText } from '@/components/AppText';
import { BristolIcon } from '@/components/BristolIcon';
import { LogIcon } from '@/components/LogIcon';
import { MoodFace } from '@/components/MoodOption';
import { Flame } from '@/components/SeverityOption';
import { TextLink } from '@/components/TextLink';
import type { DayEntry } from '@/db/db';
import { useLanguage } from '@/hooks/useLanguage';
import { useTheme } from '@/hooks/useTheme';
import { logRow, ROW_DOTS, ROW_PICTURE } from '@/lib/layout';
import { refluxNotes } from '@/lib/reflux';
import { hasRedFlag } from '@/lib/stool';
import { checkInEntryText, entryText, mealEntryText, refluxEntryText, timeLabel } from '@/lib/today';
import { radii, rowHeight, spacing } from '@/theme';

export type TimelineItemProps = {
  item: DayEntry;
  onEdit: () => void;
  onDelete: () => void;
  /** True while a delete is running, so nothing can be tapped twice. */
  disabled?: boolean;
};

export function TimelineItem({ item, onEdit, onDelete, disabled = false }: TimelineItemProps) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const { timeUnder, variant } = logRow(width, fontScale); // large text: the time goes under the name
  const [open, setOpen] = useState(false);
  const { entry } = item;
  const time = timeLabel(entry.loggedAt, entry.offsetMin);
  const { title, detail, name, more } =
    item.kind === 'meal'
      ? mealEntryText(t, item.entry)
      : item.kind === 'reflux'
        ? refluxEntryText(t, item.entry)
        : item.kind === 'checkin'
          ? checkInEntryText(t, item.entry)
          : entryText(t, item.entry);
  // The warning for a red flag (heartburn can have two), or null.
  const warning =
    item.kind === 'stool' && hasRedFlag(item.entry.symptoms)
      ? t('safety.blood.title')
      : item.kind === 'reflux' && item.entry.severity > 0
        ? refluxNotes(item.entry.tags)
            .map((note) => t(`safety.${note}.title`))
            .join('. ') || null
        : null;
  // What TalkBack reads for the row, and the end of each button's label, so
  // "Edit" says WHICH entry it edits.
  const spoken = `${time}, ${title}${detail ? `, ${detail}` : ''}${warning ? `. ${warning}` : ''}`;

  const when = (
    <AppText color="muted" variant="small">
      {time}
    </AppText>
  );

  return (
    <View>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={t('entry.hint')}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.picture} aria-hidden>
          <Picture item={item} />
        </View>
        <View style={styles.text}>
          {/* The "·" stays with the word before it, never alone on a line. */}
          <AppText weight="extraBold" variant={variant}>
            {name.replace(' · ', '\u00a0· ')}
          </AppText>
          {/* The symptoms (or tags), with the hazard triangle right after them on a red flag. */}
          {more || warning ? (
            <View style={styles.moreRow}>
              {more ? (
                <AppText color="muted" variant="small" style={styles.more}>
                  {more}
                </AppText>
              ) : null}
              {warning ? (
                <View testID="gp-warning">
                  <WarningIcon />
                </View>
              ) : null}
            </View>
          ) : null}
          {timeUnder ? when : null}
        </View>
        {timeUnder ? null : when}
        <Svg width={ROW_DOTS} height={ROW_DOTS} viewBox="0 0 24 24" aria-hidden>
          {[4, 12, 20].map((x) => (
            <Circle key={x} cx={x} cy={12} r={2.6} fill={colors.muted} />
          ))}
        </Svg>
      </Pressable>
      {open ? (
        <View style={styles.actions}>
          <TextLink label={t('entry.edit')} size="sm" onPress={onEdit} disabled={disabled} accessibilityLabel={t('entry.editSpoken', { entry: spoken })} />
          <TextLink label={t('common.delete')} size="sm" onPress={onDelete} disabled={disabled} accessibilityLabel={t('entry.deleteSpoken', { entry: spoken })} />
        </View>
      ) : null}
    </View>
  );
}

/** What kind of entry it is, drawn. The words beside it say the same. */
function Picture({ item }: { item: DayEntry }) {
  if (item.kind === 'meal') return <LogIcon icon="meal" size={26} />;
  if (item.kind === 'checkin') return <MoodFace mood={item.entry.mood} size={28} />;
  if (item.kind === 'reflux') return item.entry.severity > 0 ? <Flame size={28} /> : <LogIcon icon="heartburn" size={26} color="muted" />;
  return item.entry.bristolType !== null ? <BristolIcon type={item.entry.bristolType} size={PICTURE} /> : <NothingPassed />;
}

/** "Nothing passed": an empty circle with a line through it. */
function NothingPassed() {
  const { colors } = useTheme();
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={9} stroke={colors.muted} strokeWidth={2.4} fill="none" />
      <Path d="M6 18L18 6" stroke={colors.muted} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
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

/** The pictures' column, so the names line up. */
export const PICTURE = ROW_PICTURE;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.gap, minHeight: rowHeight - spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.chip },
  pressed: { opacity: 0.6 },
  picture: { width: PICTURE, alignItems: 'center' },
  text: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, paddingLeft: PICTURE + spacing.gap - spacing.sm },
  moreRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  more: { flexShrink: 1 },
});
