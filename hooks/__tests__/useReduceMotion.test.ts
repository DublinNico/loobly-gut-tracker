// hooks/useReduceMotion.ts: the one Reduce Motion hook (CLAUDE.md Motion).
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { useReduceMotion } from '@/hooks/useReduceMotion';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const Reanimated = require('react-native-reanimated') as { useReducedMotion: jest.Mock };
const realRead = AccessibilityInfo.isReduceMotionEnabled;

afterEach(() => {
  AccessibilityInfo.isReduceMotionEnabled = realRead;
  Reanimated.useReducedMotion.mockReturnValue(false);
  jest.restoreAllMocks();
});

describe('useReduceMotion', () => {
  it('TC-FR12-05 a screen that opens after the setting changed asks the phone again', async () => {
    Reanimated.useReducedMotion.mockReturnValue(false); // read when the app started
    AccessibilityInfo.isReduceMotionEnabled = () => Promise.resolve(true); // turned on since
    const { result } = await renderHook(() => useReduceMotion());
    await act(async () => {});
    expect(result.current).toBe(true);
  });

  it('TC-FR12-05 follows the setting live while the screen is open', async () => {
    let onChange: ((on: boolean) => void) | undefined;
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_event, handler) => {
      onChange = handler as (on: boolean) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>;
    });
    const { result } = await renderHook(() => useReduceMotion());
    await act(async () => {});
    expect(result.current).toBe(false);
    await act(async () => onChange!(true));
    expect(result.current).toBe(true);
    await act(async () => onChange!(false));
    expect(result.current).toBe(false);
  });

  it('TC-FR12-05 a change heard before the opening read answers wins (the late answer is older)', async () => {
    let answer!: (on: boolean) => void;
    AccessibilityInfo.isReduceMotionEnabled = () => new Promise<boolean>((resolve) => (answer = resolve));
    let onChange: ((on: boolean) => void) | undefined;
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_event, handler) => {
      onChange = handler as (on: boolean) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>;
    });
    const { result } = await renderHook(() => useReduceMotion());
    await act(async () => onChange!(true)); // the user turns it on...
    await act(async () => answer(false)); // ...then the read from before that arrives
    expect(result.current).toBe(true);
  });
});

