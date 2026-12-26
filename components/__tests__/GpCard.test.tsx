// Component tests for the GP card: calm information that can't be dismissed.
import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { GP_CARD_BLOOD_MESSAGE, GP_CARD_TITLE, GpCard } from '../GpCard';

describe('GpCard', () => {
  it('TC-FR17-01 shows the heading and the message, read out as one item', async () => {
    await render(<GpCard />);
    expect(screen.getByText(GP_CARD_TITLE)).toBeTruthy();
    expect(screen.getByText(GP_CARD_BLOOD_MESSAGE)).toBeTruthy();
    expect(screen.getByLabelText(`${GP_CARD_TITLE}. ${GP_CARD_BLOOD_MESSAGE}`)).toBeTruthy();
  });

  it('has no button, so it cannot be dismissed', async () => {
    await render(<GpCard />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('never diagnoses', () => {
    expect(GP_CARD_BLOOD_MESSAGE).not.toMatch(/cancer|you have|diagnos/i);
  });
});
