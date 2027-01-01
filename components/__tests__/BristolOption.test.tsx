// Component tests for one Bristol tile: a radio button that says its type and
// zone, and reports its type when tapped.
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { BristolOption } from '../BristolOption';

describe('BristolOption', () => {
  it('TC-FR01-07 is a radio named with its type, label and zone', async () => {
    await render(<BristolOption type={4} width={48} selected={false} onSelect={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Type 4: Smooth and soft, Healthy' })).not.toBeChecked();
    expect(screen.getByText('4')).toBeTruthy(); // its number shows under the picture
  });

  it('TC-FR01-07 reports checked when selected', async () => {
    await render(<BristolOption type={1} width={48} selected onSelect={() => {}} />);
    expect(screen.getByRole('radio', { name: 'Type 1: Hard lumps, Constipated' })).toBeChecked();
  });

  it('TC-FR01-07 sends its own type when tapped', async () => {
    const onSelect = jest.fn();
    await render(<BristolOption type={6} width={48} selected={false} onSelect={onSelect} />);
    await fireEvent.press(screen.getByRole('radio'));
    expect(onSelect).toHaveBeenCalledWith(6);
  });
});
