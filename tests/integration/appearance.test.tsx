// =============================================================================
// Integration test: light and dark (docs/REDESIGN.md)
// -----------------------------------------------------------------------------
// The switch on Today and the Settings screen, in the real provider. Only the phone's secure
// storage and its own light/dark setting are faked.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Appearance, StyleSheet, TextInput } from 'react-native';

import SettingsScreen from '@/app/settings';
import { AppText } from '@/components/AppText';
import { TodayHeader } from '@/components/TodayParts';
import { APPEARANCE_KEY, AppearanceProvider, useTheme } from '@/hooks/useTheme';
import { en } from '@/lib/i18n/en';
import { palettes } from '@/theme';

const mockStore: { saved: Record<string, string>; broken: boolean } = { saved: {}, broken: false };
jest.mock('expo-secure-store', () => ({
  getItem: (key: string) => {
    if (mockStore.broken) throw new Error('keystore');
    return mockStore.saved[key] ?? null;
  },
  setItem: (key: string, value: string) => {
    if (mockStore.broken) throw new Error('keystore');
    mockStore.saved[key] = value;
  },
}));
let mockPhone: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockPhone }));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));

const open = () =>
  render(
    <AppearanceProvider>
      <SettingsScreen />
      <Sample />
    </AppearanceProvider>,
  );
/** Something drawn in the text colour, and a half-filled field. */
function Sample() {
  const { mode } = useTheme();
  return (
    <>
      <AppText testID="sample">{mode}</AppText>
      <TextInput testID="field" defaultValue="" />
    </>
  );
}
const choice = (name: string) => within(screen.getByLabelText('Appearance')).getByRole('radio', { name });
const textColor = () => StyleSheet.flatten(screen.getByTestId('sample').props.style).color;

beforeEach(() => {
  mockStore.saved = {};
  mockStore.broken = false;
  mockPhone = 'light';
});

describe('Appearance', () => {
  it('TC-EN02-08 starts on Match my phone, and follows a dark phone', async () => {
    mockPhone = 'dark';
    await open();
    expect(choice('Match my phone')).toBeChecked();
    expect(textColor()).toBe(palettes.dark.text);
  });

  it('TC-EN02-08 Dark changes the colours straight away, is saved, and is there next time', async () => {
    await open();
    expect(textColor()).toBe(palettes.light.text);
    await fireEvent.press(choice('Dark'));
    expect(choice('Dark')).toBeChecked();
    expect(textColor()).toBe(palettes.dark.text);
    expect(mockStore.saved[APPEARANCE_KEY]).toBe('dark');
    await screen.unmount();
    await open();
    expect(choice('Dark')).toBeChecked();
  });

  it('TC-EN02-08 Light stays light on a dark phone', async () => {
    mockPhone = 'dark';
    await open();
    await fireEvent.press(choice('Light'));
    expect(textColor()).toBe(palettes.light.text);
  });

  it('TC-EN02-08 changing it only redraws: screens stay mounted, so a form keeps its answers', async () => {
    await open();
    const before = screen.getByTestId('field');
    await fireEvent.press(choice('Dark'));
    expect(screen.getByTestId('field')).toBe(before);
  });

  it('TC-EN02-08 storage that fails: it still opens and changes, and says the choice may not last', async () => {
    mockStore.broken = true;
    await open();
    expect(choice('Match my phone')).toBeChecked();
    await fireEvent.press(choice('Dark'));
    expect(textColor()).toBe(palettes.dark.text);
    expect(screen.getByText(en.settings.notSaved)).toBeTruthy();
  });
});

describe("The phone's own parts (clock, keyboard, status bar)", () => {
  // What the app asked the phone for, in order.
  let asked: unknown[];
  beforeEach(() => {
    asked = [];
    jest.spyOn(Appearance, 'setColorScheme').mockImplementation((scheme) => void asked.push(scheme));
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('TC-EN02-08 follow each choice, and Match my phone hands them back', async () => {
    await open();
    expect(asked).toEqual([]); // nothing chosen: the phone is left alone
    for (const name of ['Dark', 'Light', 'Match my phone']) await fireEvent.press(choice(name));
    expect(asked).toEqual(['dark', 'light', 'auto']);
  });

  it('TC-EN02-08 a saved choice is told to the phone as the app opens', async () => {
    mockStore.saved[APPEARANCE_KEY] = 'dark';
    await open();
    expect(asked).toEqual(['dark']);
  });
});

describe('The phone changes mode while Loobly is open', () => {
  const app = (
    <AppearanceProvider>
      <SettingsScreen />
      <Sample />
    </AppearanceProvider>
  );
  /** The phone goes dark: its setting changes and the app is drawn again. */
  const phoneGoesDark = async () => {
    mockPhone = 'dark';
    await screen.rerender(<AppearanceProvider>{app.props.children}</AppearanceProvider>);
  };

  it('TC-EN02-08 Match my phone follows it', async () => {
    await render(app);
    expect(textColor()).toBe(palettes.light.text);
    await phoneGoesDark();
    expect(textColor()).toBe(palettes.dark.text);
  });

  it('TC-EN02-08 a picked Light stays light; back on Match my phone it goes dark', async () => {
    await render(app);
    await fireEvent.press(choice('Light'));
    await phoneGoesDark();
    expect(textColor()).toBe(palettes.light.text);
    await fireEvent.press(choice('Match my phone'));
    expect(textColor()).toBe(palettes.dark.text);
  });
});

describe('The light/dark switch on Today', () => {
  const openSwitch = () =>
    render(
      <AppearanceProvider>
        <TodayHeader streak={6} xp={240} />
        <Sample />
      </AppearanceProvider>,
    );
  const darkSwitch = () => screen.getByRole('switch', { name: 'Dark mode' });

  it('TC-EN02-10 follows the phone until the first tap', async () => {
    mockPhone = 'dark';
    await openSwitch();
    expect(darkSwitch()).toBeChecked();
    expect(mockStore.saved[APPEARANCE_KEY]).toBeUndefined();
  });

  it('TC-EN02-10 a tap goes dark, the next goes light, and the choice is there next time', async () => {
    await openSwitch();
    expect(darkSwitch()).not.toBeChecked();
    await fireEvent.press(darkSwitch());
    expect(darkSwitch()).toBeChecked();
    expect(textColor()).toBe(palettes.dark.text);
    await screen.unmount();
    await openSwitch();
    expect(darkSwitch()).toBeChecked();
    await fireEvent.press(darkSwitch());
    expect(textColor()).toBe(palettes.light.text);
    expect(mockStore.saved[APPEARANCE_KEY]).toBe('light');
  });

  it("TC-EN02-10 if it can't be saved it still changes, and says so", async () => {
    mockStore.broken = true;
    await openSwitch();
    await fireEvent.press(darkSwitch());
    expect(textColor()).toBe(palettes.dark.text);
    expect(screen.getByText(en.settings.notSaved)).toBeTruthy();
  });
});
