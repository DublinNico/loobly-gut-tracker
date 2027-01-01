// =============================================================================
// components/PopUp.tsx: a card over a dimmed screen
// -----------------------------------------------------------------------------
// Questions, the water goal, "+ Add to this day" use it. Only the
// card works while it's open (CLAUDE.md Motion, "Stage the focus"). Android Back
// closes it. With a very large font the card scrolls instead of being cut off.
// =============================================================================
import type { ReactNode } from 'react';
import { Modal, ScrollView, View } from 'react-native';

import { makeStyles } from '@/hooks/useTheme';
import { radii, spacing } from '@/theme';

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

const useStyles = makeStyles((colors, scrim) => ({
  scrim: { flex: 1, backgroundColor: scrim, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '90%',
    backgroundColor: colors.card,
    borderRadius: radii.card,
    overflow: 'hidden',
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { padding: spacing.lg, gap: spacing.sm },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.sm },
}));
