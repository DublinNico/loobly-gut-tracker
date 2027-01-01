// The Daily goals card: each goal has its own colour in the ring.
import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { DailyGoals } from '../TodayParts';
import type { GoalRow } from '@/lib/today';

const KEYS = ['stool', 'meals', 'water', 'mood'] as const;
const rows = (done: boolean) => KEYS.map((key) => ({ key, label: key, value: 1, max: 1, shown: '1/1', done }) satisfies GoalRow);
const ringColors = () => KEYS.map((key) => JSON.stringify(screen.getByTestId(`ring-${key}`, { includeHiddenElements: true }).props.stroke));

describe('DailyGoals', () => {
  it('TC-FR13-12 four done goals have four different colours', async () => {
    await render(<DailyGoals rows={rows(true)} />);
    expect(new Set(ringColors()).size).toBe(4);
  });

  it('TC-FR13-12 goals that are not done all have the empty colour', async () => {
    await render(<DailyGoals rows={rows(false)} />);
    expect(new Set(ringColors()).size).toBe(1);
  });

  it("TC-FR13-12 water's amount isn't written here (its tile has it), but TalkBack still reads it", async () => {
    const water: GoalRow = { key: 'water', label: 'Drink 2 L water', value: 750, max: 2000, shown: '750 ml / 2 L', done: false };
    await render(<DailyGoals rows={[water]} onPressWater={() => {}} />);
    expect(screen.queryByText(/750/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Drink 2 L water, 750 ml / 2 L' })).toBeTruthy();
  });
});
