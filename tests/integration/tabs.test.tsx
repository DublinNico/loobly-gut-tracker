// =============================================================================
// Integration test: the bottom menu (wireframe Main.png)
// -----------------------------------------------------------------------------
// The real tab layout in the real router; only the four screens are stand-ins.
// =============================================================================
import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { StyleSheet, Text } from 'react-native';

import TabLayout from '@/app/(tabs)/_layout';
import { colors } from '@/theme';

const page = (name: string) =>
  function Page() {
    return <Text>{name} screen</Text>;
  };
const openApp = async () => {
  await renderRouter({
    '(tabs)/_layout': TabLayout,
    '(tabs)/index': page('Today'),
    '(tabs)/log': page('Log'),
    '(tabs)/medicines': page('Medicines'),
    '(tabs)/insights': page('Insights'),
  });
};
const tab = (name: string) => screen.getByRole('tab', { name });
const box = (name: string) => StyleSheet.flatten(tab(name).props.style);

describe('The bottom menu', () => {
  it('TC-EN03-06 has four tabs in order, each with its name for TalkBack and no visible words', async () => {
    await openApp();
    expect(screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel)).toEqual(['Today', 'Log', 'Medicines', 'Insights']);
    expect(screen.queryByText('Medicines')).toBeNull();
  });

  it.each([
    ['Today', colors.oliveTint, colors.oliveTintEdge],
    ['Log', colors.terracottaTint, colors.terracottaTintEdge],
    ['Medicines', colors.berryTint, colors.berryTintEdge],
    ['Insights', colors.tealTint, colors.tealTintEdge],
  ])('TC-EN03-06 tapping %s opens it, and only that tab has a box', async (name, fill, edge) => {
    await openApp();
    await fireEvent.press(tab(name));
    expect(await screen.findByText(`${name} screen`)).toBeTruthy();
    expect(tab(name)).toBeSelected();
    expect(box(name)).toMatchObject({ backgroundColor: fill, borderColor: edge });
    for (const other of ['Today', 'Log', 'Medicines', 'Insights'].filter((t) => t !== name)) {
      expect(tab(other)).not.toBeSelected();
      expect(box(other).backgroundColor).toBeUndefined();
      expect(box(other).borderColor).toBe('transparent');
    }
  });
});
