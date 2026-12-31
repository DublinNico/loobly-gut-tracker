// Component tests for ChunkyButton.
// React Native Testing Library (RNTL) renders the component in memory (no
// phone needed), then lets us find things the way a user or screen reader
// would: by role and label. In RNTL 14, render() and fireEvent are async, so
// every test is `async` and uses `await`.
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ChunkyButton, chunkyPressStyle } from '../ChunkyButton';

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

  it('TC-FR02-11 disabled with onPressDisabled: a tap runs only that, and TalkBack still hears "disabled"', async () => {
    const onPress = jest.fn();
    const onPressDisabled = jest.fn();
    await render(<ChunkyButton label="Save" onPress={onPress} disabled onPressDisabled={onPressDisabled} />);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPressDisabled).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('onPressDisabled is ignored while enabled', async () => {
    const onPress = jest.fn();
    const onPressDisabled = jest.fn();
    await render(<ChunkyButton label="Save" onPress={onPress} onPressDisabled={onPressDisabled} />);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeEnabled();
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPressDisabled).not.toHaveBeenCalled();
  });

  it('uses accessibilityLabel instead of the label when given', async () => {
    await render(<ChunkyButton label="+" accessibilityLabel="Add a glass of water" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Add a glass of water' })).toBeOnTheScreen();
  });
});

describe('chunkyPressStyle (the press effect, issue #2 Scenario 2)', () => {
  // Bottom border + bottom padding = the space under the label. It must stay
  // the same when pressed, or everything below the button would jump.
  const bottomSpace = (pressed: boolean) => {
    const s = chunkyPressStyle(pressed);
    return s.borderBottomWidth + s.paddingBottom;
  };

  it('rests with a 5px bottom border and no shift', () => {
    expect(chunkyPressStyle(false)).toMatchObject({ borderBottomWidth: 5, transform: [{ translateY: 0 }] });
  });

  it('TC-EN02-04 when pressed, moves down 3px and thins the border to 2px', () => {
    expect(chunkyPressStyle(true)).toMatchObject({ borderBottomWidth: 2, transform: [{ translateY: 3 }] });
  });

  it('TC-EN02-05 keeps the same height pressed or not', () => {
    expect(bottomSpace(true)).toBe(bottomSpace(false));
  });
});
