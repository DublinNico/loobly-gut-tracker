// Component tests for QuickLogButton: haptic on tap; tick and pulse on a
// counted tap; Reduce Motion keeps the tick but drops the pulse (Stage 7).
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Animated } from 'react-native';

import { QuickLogButton, TICK_MS } from '../QuickLogButton';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Haptics = require('expo-haptics') as { impactAsync: jest.Mock };

// Reduce Motion comes from hooks/useReduceMotion.ts, which starts from Reanimated's reading (mocked in tests/setup).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Reanimated = require('react-native-reanimated') as { useReducedMotion: jest.Mock };
let reduceMotion = false;
beforeEach(() => {
  jest.useFakeTimers();
  reduceMotion = false;
  Reanimated.useReducedMotion.mockImplementation(() => reduceMotion);
  jest.spyOn(Animated, 'sequence');
  jest.clearAllMocks();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function renderButton(confirmKey = 0, onPress = jest.fn()) {
  const view = await render(
    <QuickLogButton name="Water" icon="water" value="250" unit="ml" accessibilityLabel="Add a glass of water, 250 ml today" onPress={onPress} confirmKey={confirmKey} />,
  );
  return { view, onPress };
}

describe('QuickLogButton', () => {
  it('TC-FR05-07 shows the name and the amount, and TalkBack reads the action and total', async () => {
    await renderButton();
    expect(screen.getByText('Water')).toBeTruthy();
    expect(screen.getByText('250')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add a glass of water, 250 ml today' })).toBeTruthy();
  });

  it('TC-FR05-07 a tap calls onPress and fires a light haptic straight away', async () => {
    const { onPress } = await renderButton();
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
  });

  it('TC-FR05-07 no tick and no pulse before anything is logged', async () => {
    await renderButton(0);
    expect(screen.getByTestId('quick-log-icon')).toBeTruthy();
    expect(Animated.sequence).not.toHaveBeenCalled();
  });

  it('TC-FR05-07 a counted tap shows the tick and pulses once; the drop comes back', async () => {
    const { view, onPress } = await renderButton(0);
    await view.rerender(<QuickLogButton name="Water" icon="water" value="250" unit="ml" accessibilityLabel="Add" onPress={onPress} confirmKey={1} />);
    expect(screen.getByTestId('quick-log-tick')).toBeTruthy();
    expect(Animated.sequence).toHaveBeenCalledTimes(1);
    await act(() => jest.advanceTimersByTime(TICK_MS));
    expect(screen.getByTestId('quick-log-icon')).toBeTruthy();
  });

  it('TC-FR05-07 Reduce Motion: the tick still shows, but nothing scales', async () => {
    reduceMotion = true;
    const { view, onPress } = await renderButton(0);
    await act(async () => {}); // let the Reduce Motion read finish
    (Animated.sequence as unknown as jest.Mock).mockClear();
    await view.rerender(<QuickLogButton name="Water" icon="water" value="250" unit="ml" accessibilityLabel="Add" onPress={onPress} confirmKey={1} />);
    expect(screen.getByTestId('quick-log-tick')).toBeTruthy();
    expect(Animated.sequence).not.toHaveBeenCalled();
  });

  it('TC-FR05-07 a long press runs onLongPress with a haptic, and TalkBack gets it as a named action', async () => {
    const onLongPress = jest.fn();
    await render(
      <QuickLogButton name="Water" icon="water" value="250" unit="ml" accessibilityLabel="Add" onPress={jest.fn()} confirmKey={0} onLongPress={onLongPress} longPressLabel="Remove all water today" />,
    );
    const tile = screen.getByRole('button', { name: 'Add' });
    expect(tile.props.accessibilityActions).toEqual([{ name: 'longpress', label: 'Remove all water today' }]);
    await fireEvent(tile, 'longPress');
    await fireEvent(tile, 'accessibilityAction', { nativeEvent: { actionName: 'longpress' } });
    expect(onLongPress).toHaveBeenCalledTimes(2);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
  });
});
