// Component tests for Mascot (Gus): every mood draws without crashing, and Gus
// is hidden from screen readers unless he's given a description.
import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { Mascot, type MascotMood } from '../Mascot';

const MOODS: MascotMood[] = ['happy', 'waving', 'cheering', 'thinking', 'onOlive'];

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
});
