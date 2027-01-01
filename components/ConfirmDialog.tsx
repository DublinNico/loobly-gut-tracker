// =============================================================================
// components/ConfirmDialog.tsx: a small "are you sure?" pop-up
// -----------------------------------------------------------------------------
// Our own instead of Android's Alert: it looks like Loobly in both modes, works
// in the web preview, and can be tested like any other component.
//
//   <ConfirmDialog
//     visible={open}
//     title="Discard this log?"
//     message="You haven't saved these choices yet."
//     cancelLabel="Keep editing"   // the main button: the SAFE choice, on top
//     confirmLabel="Discard"       // the link under it
//     onCancel={() => setOpen(false)}
//     onConfirm={leave}
//   />
// Android Back while it's open = cancel (the safe choice).
// =============================================================================

import { AppText } from '@/components/AppText';
import { PillButton } from '@/components/PillButton';
import { PopUp } from '@/components/PopUp';
import { TextLink } from '@/components/TextLink';

type ConfirmDialogProps = {
  visible: boolean;
  /** A short question, e.g. "Discard this log?". */
  title: string;
  /** One or two full sentences saying what will happen. */
  message: string;
  /** The action the dialog is asking about, e.g. "Discard". */
  confirmLabel: string;
  /** The safe way out, e.g. "Keep editing". */
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({ visible, title, message, confirmLabel, cancelLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <PopUp
      visible={visible}
      onClose={onCancel}
      testID="confirm-dialog"
      footer={
        <>
          <PillButton label={cancelLabel} size="lg" onPress={onCancel} />
          <TextLink label={confirmLabel} onPress={onConfirm} />
        </>
      }>
      <AppText weight="black" variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      <AppText color="muted">{message}</AppText>
    </PopUp>
  );
}
