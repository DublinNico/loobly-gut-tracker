// =============================================================================
// Integration test: Irish and English (EN-06, FR-30)
// -----------------------------------------------------------------------------
// The real Settings screen, tab button and error screen in the real provider. Only the
// phone's secure storage and its own language are faked.
// =============================================================================
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AppState, TextInput, type AppStateStatus } from 'react-native';

import SettingsScreen from '@/app/settings';
import { ErrorScreen } from '@/components/ErrorScreen';
import { TabButton } from '@/components/TabButton';
import { LANGUAGE_KEY, LanguageProvider } from '@/hooks/useLanguage';
import { ga } from '@/lib/i18n/ga';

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
let mockPhone: string | null = 'en';
jest.mock('expo-localization', () => ({
  getLocales: () => {
    if (mockPhone === null) throw new Error('no locales');
    return [{ languageCode: mockPhone }];
  },
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));

const open = () =>
  render(
    <LanguageProvider>
      <SettingsScreen />
      <TabButton tab="today" selected height={56} showName />
      <TextInput testID="field" defaultValue="" />
    </LanguageProvider>,
  );
/** One of the choices under Language (in whichever language the screen is in). */
const choice = (name: string) => within(screen.getByLabelText(/^(Language|Teanga)$/)).getByRole('radio', { name });
const title = (name: string) => screen.queryByRole('header', { name });

/** The phone tells the app it's in front, or behind another app. */
const listeners = new Set<(state: AppStateStatus) => void>();
const appGoes = (state: AppStateStatus) => act(async () => listeners.forEach((listener) => listener(state)));

beforeEach(() => {
  mockStore.saved = {};
  mockStore.broken = false;
  mockPhone = 'en';
  listeners.clear();
  jest.mocked(AppState.addEventListener).mockClear();
  jest.mocked(AppState.addEventListener).mockImplementation((_type, heard) => {
    const listener = heard as unknown as (state: AppStateStatus) => void;
    listeners.add(listener);
    return { remove: () => void listeners.delete(listener) } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => {
  expect(listeners.size).toBe(0); // the screen has closed by now, and has stopped listening
});

describe('The language switch in Settings', () => {
  it('TC-FR30-01 Gaeilge changes the screen and the tabs at once, and is there next time', async () => {
    await open();
    expect(choice('Match my phone')).toBeChecked();
    expect(title('Settings')).toBeTruthy();
    await fireEvent.press(choice('Gaeilge'));
    expect(title(ga.settings.title)).toBeTruthy();
    expect(title('Settings')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Inniu' })).toBeTruthy();
    expect(choice('Gaeilge')).toBeChecked();
    expect(mockStore.saved[LANGUAGE_KEY]).toBe('ga');
    await screen.unmount();
    await open();
    expect(title(ga.settings.title)).toBeTruthy();
  });

  it('TC-FR30-01 English on an Irish phone', async () => {
    mockPhone = 'ga';
    await open();
    expect(title(ga.settings.title)).toBeTruthy();
    await fireEvent.press(choice('English')); // its own name, not translated
    expect(title('Settings')).toBeTruthy();
  });

  it('TC-FR30-02 changing it only redraws: a half-filled form keeps its answers', async () => {
    await open();
    const before = screen.getByTestId('field');
    await fireEvent.press(choice('Gaeilge'));
    expect(screen.getByTestId('field')).toBe(before);
  });

  it("TC-FR30-03 if it can't be saved it still changes, and says so in Irish", async () => {
    mockStore.broken = true;
    await open();
    await fireEvent.press(choice('Gaeilge'));
    expect(title(ga.settings.title)).toBeTruthy();
    expect(screen.getAllByText(ga.settings.notSaved)).toHaveLength(1); // under Language only
  });
});

describe("The phone's language changes while Loobly is open", () => {
  it('TC-EN06-06 it follows when Loobly comes back to the front', async () => {
    await open();
    mockPhone = 'ga';
    await appGoes('background');
    expect(title('Settings')).toBeTruthy();
    await appGoes('active');
    expect(title(ga.settings.title)).toBeTruthy();
  });

  it('TC-EN06-06 a picked language stays', async () => {
    await open();
    await fireEvent.press(choice('English'));
    mockPhone = 'ga';
    await appGoes('active');
    expect(title('Settings')).toBeTruthy();
  });

  it("TC-EN06-06 a phone that can't say: English", async () => {
    mockPhone = null;
    await open();
    expect(title('Settings')).toBeTruthy();
  });
});

describe('The error screen', () => {
  it.each([
    ['en', 'Something went wrong', 'Retry'],
    ['ga', ga.errorScreen.title, ga.errorScreen.retry],
  ])('TC-EN06-07 on a phone in %s', async (phone, heading, button) => {
    mockPhone = phone;
    const retry = jest.fn(async () => {});
    await render(<ErrorScreen error={new Error('disk full')} retry={retry} />);
    expect(title(heading)).toBeTruthy();
    expect(screen.getByText('disk full')).toBeTruthy(); // for support
    await fireEvent.press(screen.getByRole('button', { name: button }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
