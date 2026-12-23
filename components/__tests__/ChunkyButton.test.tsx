// Component tests for ChunkyButton.
// React Native Testing Library (RNTL) renders the component in memory (no
// phone needed), then lets us find things the way a user or screen reader
// would: by role and label. In RNTL 14, render() and fireEvent are async, so
// every test is `async` and uses `await`.
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ChunkyButton } from '../ChunkyButton';

describe('ChunkyButton', () => {
  it('shows its label and is announced as a button', async () => {
    await render(<ChunkyButton label="Save" onPress={() => {}} />);
    // getByRole fails the test if no button called "Save" exists.
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
  });

  it('calls onPress once when tapped', async () => {
    // jest.fn() is a "spy": a fake function that records how it was called.
    const onPress = jest.fn();
    await render(<ChunkyButton label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', async () => {
    const onPress = jest.fn();
    await render(<ChunkyButton label="Save" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('uses accessibilityLabel instead of the label when given', async () => {
    await render(<ChunkyButton label="+" accessibilityLabel="Add a glass of water" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Add a glass of water' })).toBeOnTheScreen();
  });
});
