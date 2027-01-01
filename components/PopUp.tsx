// =============================================================================
// components/PopUp.tsx: a card over a dimmed screen, and its rows
// -----------------------------------------------------------------------------
// Questions, the water goal, "+ Add to this day" use it. Only the
// card works while it's open (CLAUDE.md Motion, "Stage the focus"). Android Back
// closes it. With a very large font the card scrolls instead of being cut off.
// =============================================================================
import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { LogIcon, type LogIconName } from '@/components/LogIcon';
import { makeStyles } from '@/hooks/useTheme';
import { radii, rowHeight, spacing } from '@/theme';

type PopUpProps = {
  visible: boolean;
  /** Android Back. */
  onClose: () => void;
  /** The part that scrolls if there isn't room. */
  children: ReactNode;
  /** Buttons pinned under it. */
  footer?: ReactNode;
  testID?: string;
};

export function PopUp({ visible, onClose, children, footer, testID }: PopUpProps) {
  const styles = useStyles();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      testID={testID ? `${testID}-modal` : undefined}>
      <View style={styles.scrim}>
        {/* accessibilityViewIsModal: TalkBack reads only the card while it's open. */}
        <View style={styles.card} accessibilityViewIsModal testID={testID}>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

type PopUpRowProps = {
  label: string;
  icon?: LogIconName;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
};

/** One action in a pop-up's list, e.g. "Meal" or "Remove a glass". */
export function PopUpRow({ label, icon, onPress, disabled = false, accessibilityLabel }: PopUpRowProps) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed, disabled && styles.off]}>
      {icon ? <LogIcon icon={icon} /> : null}
      <AppText weight="extraBold" style={styles.rowLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors, scrim) => ({
  scrim: { flex: 1, backgroundColor: scrim, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '90%',
    backgroundColor: colors.raised,
    borderRadius: radii.card,
    overflow: 'hidden',
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { padding: spacing.lg, gap: spacing.sm },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.gap,
    minHeight: rowHeight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.field,
    backgroundColor: colors.quiet,
  },
  rowPressed: { backgroundColor: colors.track },
  rowLabel: { flexShrink: 1 },
  off: { opacity: 0.5 },
}));
