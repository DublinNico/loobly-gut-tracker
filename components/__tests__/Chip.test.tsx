// Component tests for Chip: it must report the NEW value when tapped and tell
// screen readers whether it's checked.
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { Chip } from '../Chip';

describe('Chip', () => {
  it('asks to switch ON when tapped while off', async () => {
    const onToggle = jest.fn();
    await render(<Chip label="Straining" selected={false} onToggle={onToggle} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Straining' }));
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it('asks to switch OFF when tapped while on', async () => {
    const onToggle = jest.fn();
    await render(<Chip label="Straining" selected onToggle={onToggle} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Straining' }));
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  it('tells screen readers whether it is checked', async () => {
    const { rerender } = await render(<Chip label="Pain" selected={false} onToggle={() => {}} />);
    expect(screen.getByRole('checkbox', { name: 'Pain' })).not.toBeChecked();

    // rerender = same component, new props (as if the screen's state changed).
    await rerender(<Chip label="Pain" selected onToggle={() => {}} />);
    expect(screen.getByRole('checkbox', { name: 'Pain' })).toBeChecked();
  });
});
