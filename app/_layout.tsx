import {
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
  useFonts,
} from '@expo-google-fonts/nunito';
import { DefaultTheme, router, Stack, ThemeProvider, useRootNavigationState } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';
import 'react-native-reanimated';

import { DB_NAME, initDatabase, introSeen } from '@/db/db';
import { LanguageProvider } from '@/hooks/useLanguage';
import { AppearanceProvider, useTheme } from '@/hooks/useTheme';
import { shouldShowIntro } from '@/lib/launch';

// Expo Router shows this instead of the app if a screen crashes or the app can't open.
export { ErrorScreen as ErrorBoundary } from '@/components/ErrorScreen';

export const unstable_settings = {
  anchor: '(tabs)',
};

// Keep the native splash up until fonts AND the database are ready.
// Order: fonts load -> database opens and migrates -> AppShell mounts and
// hides the splash -> Today appears. Users only ever see the splash.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({ Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  // Fonts not ready yet: render nothing (the splash is still covering the screen).
  if (!loaded) {
    return null;
  }

  return (
    // SQLiteProvider renders nothing (the splash is still up) until onInit
    // finishes, then mounts AppShell. If onInit fails, the error goes to the
    // ErrorBoundary above, and its Retry mounts the provider again, which
    // opens the database again. (The `useSuspense` mode would remember the
    // first failure and hand it straight back on every Retry.)
    // AppearanceProvider: light or dark, known before anything is drawn.
    // LanguageProvider: Irish or English, known just as early.
    <AppearanceProvider>
      <LanguageProvider>
        <SQLiteProvider databaseName={DB_NAME} onInit={openDatabase}>
          <AppShell />
        </SQLiteProvider>
      </LanguageProvider>
    </AppearanceProvider>
  );
}

/**
 * Opens and migrates the database (db/db.ts). If that fails, hide the splash
 * first so the error screen (ErrorBoundary above) is visible instead of a
 * splash that never goes away, then pass the error on.
 */
async function openDatabase(db: SQLiteDatabase): Promise<void> {
  try {
    await initDatabase(db);
  } catch (e) {
    await SplashScreen.hideAsync();
    throw e;
  }
}

/**
 * Which open copy of a log screen a push may reuse: the same entry's edit form,
 * the new form, or the new form for one picked day. Never one for the other: a
 * reused screen keeps its answers, so a new log would open filled with the entry
 * that was being edited.
 */
function oneCopyPerEntry(name: string, params: { editId?: unknown; day?: unknown }): string {
  return `${name}:${String(params.editId ?? params.day ?? 'new')}`;
}

/**
 * The app itself. It only mounts once fonts and the database are ready.
 * First launch (FR-26): if the intro hasn't been seen, go to it BEFORE the
 * splash is hidden, so Today never flashes up first. If that check fails,
 * go straight to the app (never block it for an intro).
 */
function AppShell() {
  const db = useSQLiteContext();
  const { colors, mode } = useTheme();
  // Navigation colours, so screen transitions never flash the other mode.
  const navTheme = useMemo(
    () => ({
      ...DefaultTheme,
      dark: mode === 'dark',
      colors: {
        ...DefaultTheme.colors,
        primary: colors.text,
        background: colors.page,
        card: colors.raised,
        text: colors.text,
        border: colors.track,
      },
    }),
    [colors, mode],
  );
  // What's behind every screen (it can show while a modal slides or the phone turns).
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.page).catch(() => {});
  }, [colors.page]);
  // Navigating before the navigator is ready is ignored on a phone: wait for it.
  const navReady = !!useRootNavigationState()?.key;
  useEffect(() => {
    if (!navReady) return;
    let cancelled = false;
    (async () => {
      const showIntro = await shouldShowIntro(() => introSeen(db));
      if (!cancelled && showIntro) router.replace('/intro');
      await SplashScreen.hideAsync();
    })();
    return () => {
      cancelled = true;
    };
  }, [db, navReady]);

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack>
        {/* Fade (not slide) when the intro hands over to Today; (tabs) is only ever
            shown this way after the intro, so nothing else changes. */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
        {/* First launch only (FR-26): no header, no swipe back, no slide. */}
        <Stack.Screen name="intro" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
        {/* Log screens open as MODALS: they slide up over the tabs, and
            closing one (X or Android Back) returns to where you were.
            dangerouslySingular (Expo Router's name for it) = no second copy:
            a fast double tap reuses the open screen. Otherwise a second,
            out-of-date copy would wait underneath, and saving that one could
            blank today's check-in or log something twice.
            Check-in: one copy in all (its circle and Edit open the same entry).
            The others: one new form (and one per past day), and one edit form per entry. */}
        <Stack.Screen name="log-stool" dangerouslySingular={oneCopyPerEntry} options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="log-meal" dangerouslySingular={oneCopyPerEntry} options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="log-reflux" dangerouslySingular={oneCopyPerEntry} options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="check-in" dangerouslySingular options={{ presentation: 'modal', headerShown: false }} />
        {/* gestureEnabled: false = no swipe-down to dismiss on iOS, so the
            user leaves Saved on purpose (Continue or Undo). */}
        <Stack.Screen name="saved" options={{ presentation: 'modal', headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="settings" dangerouslySingular options={{ presentation: 'modal', headerShown: false }} />
        {/* "See those meals" on Insights. */}
        <Stack.Screen name="pattern-meals" dangerouslySingular options={{ presentation: 'modal', headerShown: false }} />
        {/* Development only (it redirects home in a release build). */}
        <Stack.Screen name="gallery" options={{ title: 'Component gallery' }} />
      </Stack>
    </ThemeProvider>
  );
}
