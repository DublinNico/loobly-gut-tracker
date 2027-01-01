// Component tests for PillButton.
// React Native Testing Library (RNTL) renders the component in memory (no
// phone needed), then lets us find things the way a user or screen reader
// would: by role and label. In RNTL 14, render() and fireEvent are async, so
// every test is `async` and uses `await`.
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { palettes } from '@/theme';

import { PillButton } from '../PillButton';

describe('PillButton', () => {
  it('shows its label and is announced as a button', async () => {
    await render(<PillButton label="Save" onPress={() => {}} />);
    // getByRole fails the test if no button called "Save" exists.
    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
  });

  it('calls onPress once when tapped', async () => {
    // jest.fn() is a "spy": a fake function that records how it was called.
    const onPress = jest.fn();
    await render(<PillButton label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', async () => {
    const onPress = jest.fn();
    await render(<PillButton label="Save" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('TC-FR02-11 disabled with onPressDisabled: a tap runs only that, and TalkBack still hears "disabled"', async () => {
    const onPress = jest.fn();
    const onPressDisabled = jest.fn();
    await render(<PillButton label="Save" onPress={onPress} disabled onPressDisabled={onPressDisabled} />);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPressDisabled).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('onPressDisabled is ignored while enabled', async () => {
    const onPress = jest.fn();
    const onPressDisabled = jest.fn();
    await render(<PillButton label="Save" onPress={onPress} onPressDisabled={onPressDisabled} />);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toBeEnabled();
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPressDisabled).not.toHaveBeenCalled();
  });

  it('uses accessibilityLabel instead of the label when given', async () => {
    await render(<PillButton label="+" accessibilityLabel="Add a glass of water" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Add a glass of water' })).toBeOnTheScreen();
  });
});

describe('how it looks (docs/REDESIGN.md)', () => {
  const box = (name: string) => StyleSheet.flatten(screen.getByRole('button', { name }).props.style);

  it('TC-EN02-07 big buttons are 64 high, smaller ones 44, both with fully round ends', async () => {
    await render(
      <>
        <PillButton label="Save" size="lg" onPress={() => {}} />
        <PillButton label="Edit" variant="second" onPress={() => {}} />
      </>,
    );
    expect(box('Save').minHeight).toBe(64);
    expect(box('Edit').minHeight).toBe(44);
    for (const name of ['Save', 'Edit']) expect(box(name).borderRadius).toBeGreaterThanOrEqual(32);
  });

  it('TC-EN02-04 pressed = another shade only: nothing moves or changes size', async () => {
    await render(<PillButton label="Save" size="lg" onPress={() => {}} />);
    const resting = box('Save');
    expect(resting.backgroundColor).toBe(palettes.light.main);
    await fireEvent(screen.getByRole('button', { name: 'Save' }), 'responderGrant', { persist: () => {}, nativeEvent: {} });
    const pressed = box('Save');
    expect(pressed).toEqual({ ...resting, backgroundColor: pressed.backgroundColor });
    expect(resting.transform).toBeUndefined();
  });
});
