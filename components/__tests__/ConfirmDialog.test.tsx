// Component tests for ConfirmDialog: the "are you sure?" dialog.
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConfirmDialog } from '../ConfirmDialog';

/** Renders the dialog with spy handlers, so tests can check which one ran. */
async function renderDialog(visible = true) {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  await render(
    <ConfirmDialog
      visible={visible}
      title="Discard this log?"
      message="You haven't saved these choices yet."
      cancelLabel="Keep editing"
      confirmLabel="Discard"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return { onConfirm, onCancel };
}

describe('ConfirmDialog', () => {
  it('TC-EN03-04 shows the title, message and both buttons', async () => {
    await renderDialog();
    expect(screen.getByRole('header', { name: 'Discard this log?' })).toBeTruthy();
    expect(screen.getByText("You haven't saved these choices yet.")).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Keep editing' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Discard' })).toBeTruthy();
  });

  it('shows nothing while hidden', async () => {
    await renderDialog(false);
    expect(screen.queryByTestId('confirm-dialog')).toBeNull();
  });

  it('TC-EN03-04 Keep editing calls onCancel only', async () => {
    const { onConfirm, onCancel } = await renderDialog();
    await fireEvent.press(screen.getByRole('button', { name: 'Keep editing' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('TC-EN03-04 Discard calls onConfirm only', async () => {
    const { onConfirm, onCancel } = await renderDialog();
    await fireEvent.press(screen.getByRole('button', { name: 'Discard' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('TC-EN03-04 Android Back while open = Keep editing (the safe choice)', async () => {
    const { onConfirm, onCancel } = await renderDialog();
    // onRequestClose is what Android calls when Back is pressed over a Modal.
    await fireEvent(screen.getByTestId('confirm-dialog-modal'), 'requestClose');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
