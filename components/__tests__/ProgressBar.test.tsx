// Component tests for ProgressBar: screen readers must hear the right value.
// (The maths itself is unit-tested in lib/__tests__/progress.test.ts.)
import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { ProgressBar } from '../ProgressBar';

describe('ProgressBar', () => {
  it('reports its progress as a percentage', async () => {
    await render(<ProgressBar value={1.2} max={2} color="teal" accessibilityLabel="Water, 1.2 of 2 litres" />);
    const bar = screen.getByRole('progressbar', { name: 'Water, 1.2 of 2 litres' });
    expect(bar).toHaveAccessibilityValue({ min: 0, max: 100, now: 60 });
  });

  it('reports 100% (not more) when the goal is beaten', async () => {
    await render(<ProgressBar value={5} max={4} color="teal" accessibilityLabel="Water" />);
    expect(screen.getByRole('progressbar', { name: 'Water' })).toHaveAccessibilityValue({ now: 100 });
  });

  it('TC-FR13-01 not known (null): no number for TalkBack at all; a known 0 still says 0%', async () => {
    await render(<ProgressBar value={null} max={1} color="berry" accessibilityLabel="Mood check-in, not built yet" />);
    expect(screen.getByRole('progressbar', { name: 'Mood check-in, not built yet' }).props.accessibilityValue).toBeUndefined();
    await render(<ProgressBar value={0} max={3} color="terracotta" accessibilityLabel="Meals" />);
    expect(screen.getByRole('progressbar', { name: 'Meals' })).toHaveAccessibilityValue({ now: 0 });
  });
});

