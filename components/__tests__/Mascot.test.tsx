// Component tests for Mascot (Gus): every mood draws without crashing, and Gus
// is hidden from screen readers unless he's given a description.
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { Mascot, type MascotMood } from '../Mascot';

const MOODS: MascotMood[] = ['happy', 'waving', 'cheering', 'thinking', 'okay', 'meh', 'sad'];

describe('Mascot', () => {
  it.each(MOODS)('draws the %s mood', async (mood) => {
    const { toJSON } = await render(<Mascot mood={mood} />);
    expect(toJSON()).not.toBeNull();
  });

  it('is announced as an image when given a label', async () => {
    await render(<Mascot accessibilityLabel="Gus the bean, waving" mood="waving" />);
    expect(screen.getByRole('image', { name: 'Gus the bean, waving' })).toBeOnTheScreen();
  });

  it('is skipped by screen readers when decorative', async () => {
    await render(<Mascot />);
    expect(screen.queryByRole('image')).toBeNull();
  });

  describe('idle animation (docs/animations.md 3, Today)', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as {
      useReducedMotion: jest.Mock;
      withRepeat: jest.Mock;
      withTiming: jest.Mock;
      cancelAnimation: jest.Mock;
    };
    beforeEach(() => {
      jest.clearAllMocks();
      R.useReducedMotion.mockReturnValue(false);
    });

    it('TC-FR12-04 plays when focused: drop-in, then bob, sway and blink loop for ever', async () => {
      await render(<Mascot animation="idle" playKey={1} />);
      // Three endless loops: bob, sway, blink.
      expect(R.withRepeat).toHaveBeenCalledTimes(3);
      expect(R.withRepeat.mock.calls.every((c) => c[1] === -1)).toBe(true);
      // The drop starts 60 units up and lands at 0 (ease in), squash to 1.14 x 0.84.
      const targets = R.withTiming.mock.calls.map((c) => c[0]);
      expect(targets).toEqual(expect.arrayContaining([0, -10, 1.14, 0.84, 0.96, 1.05, 6, -6, 0.1, -5]));
    });

    it('TC-FR12-04 a new playKey (Today focused again) replays it; 0 (Today left) stops everything', async () => {
      const view = await render(<Mascot animation="idle" playKey={1} />);
      R.withRepeat.mockClear();
      await view.rerender(<Mascot animation="idle" playKey={2} />);
      expect(R.withRepeat).toHaveBeenCalledTimes(3);
      R.withRepeat.mockClear();
      R.cancelAnimation.mockClear();
      await view.rerender(<Mascot animation="idle" playKey={0} />);
      expect(R.withRepeat).not.toHaveBeenCalled();
      expect(R.cancelAnimation).toHaveBeenCalledTimes(11 * 2); // cleanup + reset, all eleven values (+ the cheer arm swing)
    });

    it('TC-FR12-05 Reduce Motion: Gus stays fully still (no drop, bob, sway or blink)', async () => {
      R.useReducedMotion.mockReturnValue(true);
      await render(<Mascot animation="idle" playKey={1} />);
      expect(R.withRepeat).not.toHaveBeenCalled();
      expect(R.withTiming).not.toHaveBeenCalled();
    });

    it('TC-FR12-05 without animation="idle" (Saved, gallery) nothing moves', async () => {
      await render(<Mascot mood="cheering" playKey={1} />);
      expect(R.withRepeat).not.toHaveBeenCalled();
    });
  });

  it('TC-FR26-02 intro: drops from high up, lands with a squash, waves twice (−22°), then bobs; Reduce Motion: still', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const R = require('react-native-reanimated') as { useReducedMotion: jest.Mock; withTiming: jest.Mock; withRepeat: jest.Mock };
    jest.clearAllMocks();
    R.useReducedMotion.mockReturnValue(false);
    await render(<Mascot mood="waving" animation="intro" playKey={1} />);
    const targets = R.withTiming.mock.calls.map((c) => c[0]);
    expect(targets.filter((t) => t === -22)).toHaveLength(2); // two waves
    expect(targets).toEqual(expect.arrayContaining([0, -10, 1.14, 0.84, 1]));
    expect(R.withRepeat).toHaveBeenCalledTimes(3); // then bob, sway, blink
    jest.clearAllMocks();
    R.useReducedMotion.mockReturnValue(true);
    await render(<Mascot mood="waving" animation="intro" playKey={1} />);
    expect(R.withTiming).not.toHaveBeenCalled();
  });
});
