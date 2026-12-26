// =============================================================================
// components/TimelineItem.tsx: one entry on the Today timeline (Stage 4)
// -----------------------------------------------------------------------------
// Shows the time, the Bristol drawing, what it was and the ticked symptoms,
// with Edit and Delete. Both are outline buttons: Today's one solid button is
// "Log a stool" (CLAUDE.md: one primary action per screen).
// =============================================================================

import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BristolIcon } from '@/components/BristolIcon';
import { Card } from '@/components/Card';
import { ChunkyButton } from '@/components/ChunkyButton';
import type { TimelineStool } from '@/db/queries';
import { entryText, timeLabel } from '@/lib/today';
import { colors, radii, spacing } from '@/theme';

type TimelineItemProps = {
  entry: TimelineStool;
  onEdit: () => void;
  onDelete: () => void;
  /** True while a delete is running, so nothing can be tapped twice. */
  disabled?: boolean;
};

export function TimelineItem({ entry, onEdit, onDelete, disabled = false }: TimelineItemProps) {
  const time = timeLabel(entry.loggedAt, entry.offsetMin);
  const { title, detail } = entryText(entry);
  // What TalkBack reads for the row, and the start of each button's label,
  // so "Edit" says WHICH entry it edits.
  const spoken = `${time}, ${title}${detail ? `, ${detail}` : ''}`;

  return (
    <Card>
      <View style={styles.row} accessible accessibilityLabel={spoken}>
        {entry.bristolType !== null ? (
          <BristolIcon type={entry.bristolType} size={40} />
        ) : (
          // "Nothing passed" has no drawing: an empty, dashed spot keeps rows lined up.
          <View style={styles.noIcon} />
        )}
        <View style={styles.text}>
          <AppText weight="bold" color="muted">
            {time}
          </AppText>
          <AppText weight="extraBold">{title}</AppText>
          {detail ? <AppText color="muted">{detail}</AppText> : null}
        </View>
      </View>
      <View style={styles.actions}>
        <ChunkyButton
          label="Edit"
          variant="outline"
          onPress={onEdit}
          disabled={disabled}
          accessibilityLabel={`Edit ${spoken}`}
          style={styles.action}
        />
        <ChunkyButton
          label="Delete"
          variant="outline"
          onPress={onDelete}
          disabled={disabled}
          accessibilityLabel={`Delete ${spoken}`}
          style={styles.action}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  noIcon: {
    width: 40,
    height: 34,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },
  text: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: { flex: 1 },
});
