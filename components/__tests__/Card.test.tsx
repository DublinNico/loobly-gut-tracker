// Component tests for Card: shows its children, and is only a button when it
// has an onPress.
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppText } from '../AppText';
import { Card } from '../Card';

describe('Card', () => {
  it('shows what is inside it', async () => {
    await render(
      <Card>
        <AppText>Daily goals</AppText>
      </Card>,
    );
    expect(screen.getByText('Daily goals')).toBeOnTheScreen();
  });

  it('is not a button without onPress', async () => {
    await render(
      <Card>
        <AppText>Plain</AppText>
      </Card>,
    );
    // queryByRole returns null instead of failing when nothing matches.
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is a button that calls onPress when one is given', async () => {
    const onPress = jest.fn();
    await render(
      <Card onPress={onPress} accessibilityLabel="Edit lunch">
        <AppText>Lunch</AppText>
      </Card>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Edit lunch' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
