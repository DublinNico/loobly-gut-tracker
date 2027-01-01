// =============================================================================
// Integration test: a double tap opens ONE log screen (Stage 7b review)
// -----------------------------------------------------------------------------
// The app's real layout (app/_layout.tsx) with the real Expo Router, so this
// checks the "one copy at most" setting itself. The screens are stand-ins:
// only which screens are open matters here.
// =============================================================================
import { describe, expect, it, jest } from '@jest/globals';
import { act, screen } from '@testing-library/react-native';
import { router, Slot } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import RootLayout from '@/app/_layout';
import { AppText } from '@/components/AppText';

jest.mock('@expo-google-fonts/nunito', () => ({ useFonts: () => [true, null] }));
jest.mock('expo-sqlite', () => ({
  SQLiteProvider: ({ children }: { children: unknown }) => children,
  useSQLiteContext: () => ({}),
}));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/db/db', () => ({ DB_NAME: 'test.db', initDatabase: jest.fn(), introSeen: () => Promise.resolve(true) }));

const stub = (name: string) =>
  function Stub() {
    return <AppText>{name}</AppText>;
  };

/** Starts the app on Today, with its real layout. */
async function openApp() {
  await renderRouter({
    _layout: RootLayout,
    '(tabs)/_layout': () => <Slot />,
    '(tabs)/index': stub('Today'),
    intro: stub('Intro'),
    saved: stub('Saved'),
    gallery: stub('Gallery'),
    'check-in': stub('/check-in'),
    'log-stool': stub('/log-stool'),
    'log-meal': stub('/log-meal'),
    'log-reflux': stub('/log-reflux'),
  });
  expect(await screen.findByText('Today')).toBeTruthy();
}

describe('no second copy of a log screen', () => {
  it.each(['/check-in', '/log-stool', '/log-meal', '/log-reflux'] as const)(
    'TC-FR04-12 opening %s twice, then closing it once, is back on Today',
    async (route) => {
      await openApp();
      await act(async () => {
        router.push(route);
        router.push(route);
      });
      expect(screen).toHavePathname(route);
      await act(async () => router.back());
      expect(screen).toHavePathname('/');
    },
  );

  it.each(['/log-stool', '/log-meal', '/log-reflux'] as const)(
    'TC-FR04-12 %s: Edit twice is one screen; Edit then the tile is a separate new form, with the edit still underneath',
    async (route) => {
      await openApp();
      const edit = { pathname: route, params: { editId: 'a' } };
      await act(async () => {
        router.push(edit);
        router.push(edit);
        router.push(route);
      });
      expect(screen).toHaveSearchParams({}); // the new form: no entry to edit
      await act(async () => router.back());
      expect(screen).toHavePathname(route);
      expect(screen).toHaveSearchParams({ editId: 'a' });
      await act(async () => router.back());
      expect(screen).toHavePathname('/');
    },
  );

  it.each(['/log-stool', '/log-meal', '/log-reflux'] as const)(
    'TC-FR29-19 %s: a double tap for a past day is one form, and a new log from Today is a separate one',
    async (route) => {
      await openApp();
      const pastDay = { pathname: route, params: { day: '2026-12-30' } };
      await act(async () => {
        router.push(pastDay);
        router.push(pastDay);
        router.push(route);
      });
      expect(screen).toHaveSearchParams({}); // for now: no day
      await act(async () => router.back());
      expect(screen).toHaveSearchParams({ day: '2026-12-30' });
      await act(async () => router.back());
      expect(screen).toHavePathname('/');
    },
  );
});
