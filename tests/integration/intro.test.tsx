// =============================================================================
// Integration test: the first-launch intro (Stage 2b, FR-26 #33)
// -----------------------------------------------------------------------------
// The real intro screen and real SQL on an in-memory SQLite; navigation,
// haptics and Reanimated are faked (tests/setup/reanimated.js).
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import IntroScreen, { EXIT_MS, SCREEN_1_MS, SCREEN_2_MS, STILL_MS } from '@/app/intro';
import { nameGusStartY } from '@/components/IntroNameScreen';
import { introSeen } from '@/db/db';
import { takeScrollTodayToTop } from '@/lib/todayScroll';
import { createTestDb, type TestDb } from '@/tests/helpers/nodeSqliteDb';

const mockState: { db: TestDb | null } = { db: null };
jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockState.db!.asExpo }));
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), dismissTo: jest.fn(), canGoBack: jest.fn(() => false) },
}));
jest.mock('@/db/key', () => ({ DB_KEY_PATTERN: /^[0-9a-f]{64}$/, getOrCreateDbKey: jest.fn() }));
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(() => Promise.resolve()), ImpactFeedbackStyle: { Light: 'light' } }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { router } = require('expo-router') as {
  router: { replace: jest.Mock; back: jest.Mock; dismissTo: jest.Mock; canGoBack: jest.Mock };
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Reanimated = require('react-native-reanimated') as { useReducedMotion: jest.Mock };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Haptics = require('expo-haptics') as { impactAsync: jest.Mock };

const intro = () => screen.getByRole('button', { name: /Tap to skip/ });
/** Moves the clock on and lets the save and navigation finish. */
async function wait(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
  await act(async () => {}); // the save (a promise) settles
}

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  mockState.db = createTestDb();
  jest.clearAllMocks();
  Reanimated.useReducedMotion.mockReturnValue(false);
});
afterEach(() => {
  jest.useRealTimers();
  mockState.db!.raw.close();
});

describe('First-launch intro', () => {
  it('TC-FR26-02 screen 1 (Gus drops in, a buzz as he lands), then screen 2 (name and tagline), then Today', async () => {
    await render(<IntroScreen />);
    expect(screen.queryByText('Get to know your gut')).toBeNull(); // screen 1: Gus only
    await wait(440);
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
    await wait(SCREEN_1_MS - 440);
    expect(screen.getByText('Get to know your gut')).toBeTruthy();
    expect(screen.getByLabelText('Loobly')).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
    await wait(SCREEN_2_MS);
    expect(await introSeen(mockState.db!.asExpo)).toBe(true); // never again
    expect(router.replace).not.toHaveBeenCalled(); // still fading out to the page colour
    await wait(EXIT_MS);
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('TC-FR26-03 a tap anywhere skips straight on, once only (and still remembers it was seen)', async () => {
    await render(<IntroScreen />);
    await fireEvent.press(intro());
    await fireEvent.press(intro());
    await wait(EXIT_MS);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(await introSeen(mockState.db!.asExpo)).toBe(true);
    await wait(SCREEN_1_MS + SCREEN_2_MS); // the timer doesn't navigate a second time
    expect(router.replace).toHaveBeenCalledTimes(1);
  });

  it('TC-FR26-04 Reduce Motion: screen 2 straight away, still, for 1 second, then on', async () => {
    Reanimated.useReducedMotion.mockReturnValue(true);
    await render(<IntroScreen />);
    expect(screen.getByText('Get to know your gut')).toBeTruthy();
    await wait(STILL_MS - 1);
    expect(screen.getByText('Get to know your gut')).toBeTruthy();
    await wait(1); // 1s still: now the fade-only hand-over starts
    await wait(EXIT_MS - 1);
    expect(router.replace).not.toHaveBeenCalled();
    await wait(1);
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('TC-FR26-03 if saving "seen" fails, it still goes on to the app', async () => {
    mockState.db!.raw.exec('DROP TABLE user_profile');
    await render(<IntroScreen />);
    await fireEvent.press(intro());
    await wait(EXIT_MS);
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('TC-FR26-03 played from the dev gallery: ends on the Today underneath (gallery closed, no second Today)', async () => {
    router.canGoBack.mockReturnValue(true);
    await render(<IntroScreen />);
    await fireEvent.press(intro());
    await wait(EXIT_MS);
    expect(router.dismissTo).toHaveBeenCalledWith('/(tabs)');
    expect(takeScrollTodayToTop()).toBe(true); // Today opens at the top, not where the gallery button was
    expect(router.back).not.toHaveBeenCalled(); // not back to the gallery
    expect(router.replace).not.toHaveBeenCalled();
    router.canGoBack.mockReturnValue(false);
  });

  it('TC-FR26-02 screen 2\'s Gus starts exactly where screen 1 left him (same size, middle of the screen), then shrinks up', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as { withTiming: jest.Mock };
    await render(<IntroScreen />);
    await wait(SCREEN_1_MS);
    // Before it's laid out: screen 1's size (150 / 120 = 1.25×), roughly in the middle.
    expect(screen.getByTestId('intro-name-gus').props.style).toMatchObject({
      transform: [{ translateY: 74 }, { scale: 1.25 }],
    });
    const shrinks = () => R.withTiming.mock.calls.filter((c) => (c[1] as { duration?: number })?.duration === 600);
    expect(shrinks()).toHaveLength(0); // waits for the real measurement
    // Laid out: the real start (nameGusStartY, tested below) replaces the guess.
    R.withTiming.mockClear();
    await act(async () => {
      fireEvent(screen.getByTestId('intro-name-screen'), 'layout', { nativeEvent: { layout: { height: 300 } } });
    });
    expect(shrinks().map((c) => c[0])).toEqual([0, 1]); // then down to his place (0) and size (1)
  });

  it('TC-FR26-04 the still name screen stays still if Reduce Motion turns off while it shows', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as { withTiming: jest.Mock };
    Reanimated.useReducedMotion.mockReturnValue(true); // on at app start...
    const read = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false); // ...since turned off
    await render(<IntroScreen />);
    await act(async () => {});
    R.withTiming.mockClear();
    await act(async () => {
      fireEvent(screen.getByTestId('intro-name-screen'), 'layout', { nativeEvent: { layout: { height: 300 } } });
    });
    const shrinks = R.withTiming.mock.calls.filter((c) => (c[1] as { duration?: number })?.duration === 600);
    expect(shrinks).toHaveLength(0); // Gus doesn't jump down and slide back up
    read.mockRestore();
  });

  it('TC-FR26-03 still ends on Today after React re-runs the screen (Fast Refresh, StrictMode)', async () => {
    await render(
      <StrictMode>
        <IntroScreen />
      </StrictMode>,
    );
    await fireEvent.press(intro());
    await wait(EXIT_MS);
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });

  it('TC-FR26-02 screen 2\'s Gus starts in the middle of the screen: half the column minus half of him (124 dp tall)', () => {
    expect(nameGusStartY(300)).toBeCloseTo(88); // 150 − 62
    expect(nameGusStartY(273)).toBeCloseTo(74.5); // the default font size
    expect(nameGusStartY(124)).toBeCloseTo(0); // a column that's only Gus: already in the middle
  });

  it('TC-FR26-04 Reduce Motion turned on mid-intro: the still name screen shows (name and tagline), then on', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { AccessibilityInfo } = require('react-native') as typeof import('react-native');
    const handlers: ((on: boolean) => void)[] = [];
    const spy = jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_event, handler) => {
      handlers.push(handler as (on: boolean) => void);
      return { remove: jest.fn() } as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>;
    });
    await render(<IntroScreen />);
    await wait(0);
    expect(screen.queryByText('Get to know your gut')).toBeNull(); // screen 1
    await act(async () => handlers.forEach((h) => h(true))); // the user turns on Remove animations
    expect(screen.getByText('Get to know your gut')).toBeTruthy();
    expect(screen.getByLabelText('Loobly')).toBeTruthy();
    spy.mockRestore();
  });

  it('TC-FR26-04 Reduce Motion turned on during screen 2: it goes still, and stays still if turned off again', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as { withTiming: jest.Mock };
    const handlers: ((on: boolean) => void)[] = [];
    const spy = jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_event, handler) => {
      handlers.push(handler as (on: boolean) => void);
      return { remove: jest.fn() } as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>;
    });
    await render(<IntroScreen />);
    await wait(SCREEN_1_MS); // screen 2, animating
    await act(async () => {
      fireEvent(screen.getByTestId('intro-name-screen'), 'layout', { nativeEvent: { layout: { height: 300 } } });
    });
    await act(async () => handlers.forEach((h) => h(true))); // Remove animations on
    expect(screen.getByTestId('intro-name-gus').props.style).toMatchObject({ transform: [{ translateY: 0 }, { scale: 1 }] });
    expect(screen.getByText('Get to know your gut')).toBeTruthy();
    R.withTiming.mockClear();
    await act(async () => handlers.forEach((h) => h(false))); // ...and off again
    const shrinks = R.withTiming.mock.calls.filter((c) => (c[1] as { duration?: number })?.duration === 600);
    expect(shrinks).toHaveLength(0); // Gus doesn't jump down and play again
    spy.mockRestore();
  });

  it('TC-FR26-04 Reduce Motion turned on during screen 1, then off again: stays on the still name screen (no replay)', async () => {
    const handlers: ((on: boolean) => void)[] = [];
    const spy = jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_event, handler) => {
      handlers.push(handler as (on: boolean) => void);
      return { remove: jest.fn() } as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>;
    });
    await render(<IntroScreen />);
    await wait(0);
    await act(async () => handlers.forEach((h) => h(true)));
    expect(screen.getByText('Get to know your gut')).toBeTruthy();
    await act(async () => handlers.forEach((h) => h(false))); // within the 1 s still
    expect(screen.getByText('Get to know your gut')).toBeTruthy(); // not back to screen 1
    await wait(SCREEN_1_MS + SCREEN_2_MS);
    await wait(EXIT_MS);
    expect(router.replace).toHaveBeenCalledWith('/(tabs)'); // and it still goes on
    spy.mockRestore();
  });
});

