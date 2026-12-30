// =============================================================================
// components/ConfirmDialog.tsx: a small "are you sure?" dialog
// -----------------------------------------------------------------------------
// First used by Log stool ("Discard this log?"); meal and heartburn logs will
// reuse it. Our own dialog instead of Android's Alert because:
//   - it uses Nunito and our chunky buttons, so it looks like Loobly;
//   - Alert does nothing on web, so the browser preview would get stuck;
//   - it can be tested like any other component.
//
// Usage:
//   <ConfirmDialog
//     visible={open}
//     title="Discard this log?"
//     message="You haven't saved these choices yet."
//     cancelLabel="Keep editing"   // solid olive: the SAFE choice is the main one
//     confirmLabel="Discard"       // outline
//     onCancel={() => setOpen(false)}
//     onConfirm={leave}
//   />
//
// Android Back while the dialog is open = cancel (the safe choice).
// =============================================================================

import { Modal, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ChunkyButton } from '@/components/ChunkyButton';
import { colors, radii, scrim, spacing, typeScale } from '@/theme';

type ConfirmDialogProps = {
  /** Shown when true. The parent owns this (a controlled component). */
  visible: boolean;
  /** A short question, e.g. "Discard this log?". */
  title: string;
  /** One or two full sentences saying what will happen. */
  message: string;
  /** The action the dialog is asking about, e.g. "Discard". Outline style. */
  confirmLabel: string;
  /** The safe way out, e.g. "Keep editing". Solid olive, the main button. */
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      visible={visible}
      transparent // we draw our own dim background (the scrim)
      animationType="fade"
      // Android Back button while the dialog is open: treat it as cancel.
      onRequestClose={onCancel}
      // Lets the dialog cover the status bar too on Android.
      statusBarTranslucent
      testID="confirm-dialog-modal">
      <View style={styles.scrim}>
        <View
          style={styles.card}
          // Screen readers: only the dialog is readable while it's open,
          // not the form behind it.
          accessibilityViewIsModal
          testID="confirm-dialog">
          <AppText weight="black" style={styles.title} accessibilityRole="header">
            {title}
          </AppText>
          <AppText color="muted" style={styles.message}>
            {message}
          </AppText>
          {/* Buttons stacked: the safe choice on top, where the thumb lands first. */}
          <View style={styles.buttons}>
            <ChunkyButton label={cancelLabel} onPress={onCancel} />
            <ChunkyButton label={confirmLabel} variant="outline" onPress={onConfirm} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 360, // stays a dialog, not a full-width sheet, on big screens
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: { ...typeScale.title },
  message: { ...typeScale.body },
  // spacing.lg between the text group and the button group (design principle).
  buttons: { gap: spacing.sm, marginTop: spacing.md },
});
