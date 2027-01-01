// =============================================================================
// Integration test: the bottom menu (wireframe Main.png)
// -----------------------------------------------------------------------------
// The real tab layout in the real router; only the four screens are stand-ins.
// =============================================================================
import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Dimensions, StyleSheet, Text } from 'react-native';

import TabLayout from '@/app/(tabs)/_layout';
import { palettes } from '@/theme';

const page = (name: string) =>
  function Page() {
    return <Text>{name} screen</Text>;
  };
let mockBottomInset = 0;
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<object>('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, left: 0, right: 0, bottom: mockBottomInset }),
}));

const openApp = async () => {
  await renderRouter({
    '(tabs)/_layout': TabLayout,
    '(tabs)/index': page('Today'),
    '(tabs)/history': page('History'),
    '(tabs)/medicines': page('Medicines'),
    '(tabs)/insights': page('Insights'),
  });
};
const tab = (name: string) => screen.getByRole('tab', { name });
const wordColour = (name: string) => StyleSheet.flatten(screen.getByText(name).props.style).color;

/** Runs `test` with this phone font size, then puts the window back. */
async function withFontScale(fontScale: number, test: () => Promise<void>) {
  const window = Dimensions.get('window');
  Dimensions.set({ window: { ...window, width: 412, fontScale } });
  try {
    await test();
    await screen.unmount();
  } finally {
    Dimensions.set({ window });
  }
}

describe('The bottom menu', () => {
  it('TC-EN03-06 has four tabs in order, each with its name for TalkBack and under its icon', async () => {
    await withFontScale(1, async () => {
      await openApp();
      const names = ['Today', 'History', 'Medicines', 'Insights'];
      expect(screen.getAllByRole('tab').map((t) => t.props.accessibilityLabel)).toEqual(names);
      for (const name of names) expect(screen.getByText(name)).toBeTruthy();
    });
  });

  it('TC-EN03-06 with a very large font only the icons show (TalkBack still has the names)', async () => {
    await withFontScale(2, async () => {
      await openApp();
      expect(screen.queryByText('Medicines')).toBeNull();
      expect(tab('Medicines')).toBeTruthy();
    });
  });

  it.each(['Today', 'History', 'Medicines', 'Insights'])('TC-EN03-06 tapping %s opens it, and only that tab has the open colour', async (name) => {
    await openApp();
    await fireEvent.press(tab(name));
    expect(await screen.findByText(`${name} screen`)).toBeTruthy();
    expect(tab(name)).toBeSelected();
    expect(wordColour(name)).toBe(palettes.light.tabOpen);
    for (const other of ['Today', 'History', 'Medicines', 'Insights'].filter((t) => t !== name)) {
      expect(tab(other)).not.toBeSelected();
      expect(wordColour(other)).toBe(palettes.light.tab);
    }
  });

  // BVA: no phone buttons (0), a gesture line (24) and a three-button bar (48).
  it.each([0, 24, 48])('TC-EN03-07 with %s dp of phone buttons the flat bar keeps that room free under the tabs', async (inset) => {
    mockBottomInset = inset;
    await withFontScale(1, async () => {
      await openApp();
      let node = tab('Today').parent;
      while (node && StyleSheet.flatten(node.props.style)?.height !== 72 + inset) node = node.parent;
      if (!node) throw new Error(`No bar ${72 + inset} high.`);
      const bar = StyleSheet.flatten(node.props.style);
      expect(bar).toMatchObject({ paddingBottom: 8 + inset });
      expect(bar.position).not.toBe('absolute'); // it takes its own room: nothing ends up behind it
    });
  });
});
