// Component tests for ChunkyButton.
// React Native Testing Library (RNTL) renders the component in memory (no
// phone needed), then lets us find things the way a user or screen reader
// would: by role and label. In RNTL 14, render() and fireEvent are async, so
// every test is `async` and uses `await`.
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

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

describe('The big buttons are 54dp tall, as in the wireframes', () => {
  /** The button's height with `lines` lines of text, from its own styles. */
  function height(name: string, lines: number) {
    const box = StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
    const text = StyleSheet.flatten(screen.getByText(name).props.style);
    const top = box.borderTopWidth ?? box.borderWidth ?? 0;
    const inside = top + box.paddingTop + lines * text.lineHeight + box.paddingBottom + box.borderBottomWidth;
    return Math.max(box.minHeight, inside);
  }

  it('TC-EN02-07 SAVE on one line, and the button beside it on one or two lines', async () => {
    await render(
      <>
        <ChunkyButton label="SAVE" size="lg" onPress={() => {}} />
        <ChunkyButton label="TRIED, NOTHING PASSED" variant="outline" size="besideSave" onPress={() => {}} />
      </>,
    );
    expect(height('SAVE', 1)).toBe(54);
    expect(height('TRIED, NOTHING PASSED', 1)).toBe(54);
    expect(height('TRIED, NOTHING PASSED', 2)).toBe(54);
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
    // The shorter buttons pass their own padding.
    const short = [true, false].map((pressed) => chunkyPressStyle(pressed, 2));
    expect(short[0].borderBottomWidth + short[0].paddingBottom).toBe(short[1].borderBottomWidth + short[1].paddingBottom);
  });
});
