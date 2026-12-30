import {
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
  useFonts,
} from '@expo-google-fonts/nunito';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';

import { DB_NAME, initDatabase } from '@/db/db';
import { colors } from '@/theme';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  anchor: '(tabs)',
};

// Keep the native splash up until fonts AND the database are ready.
// Order: fonts load -> database opens and migrates -> AppShell mounts and
// hides the splash -> Today appears. Users only ever see the splash.
SplashScreen.preventAutoHideAsync();

// Navigation colours, so screen transitions never flash white or dark.
const looblyTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.olive,
    background: colors.bg,
    card: colors.card,
    text: colors.ink,
    border: colors.border,
  },
};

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
    <SQLiteProvider databaseName={DB_NAME} onInit={openDatabase}>
      <AppShell />
    </SQLiteProvider>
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

/** The app itself. It only mounts once fonts and the database are ready. */
function AppShell() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <ThemeProvider value={looblyTheme}>
      <StatusBar style="dark" />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        {/* Log screens open as MODALS: they slide up over the tabs, and
            closing one (X or Android Back) returns to where you were. */}
        <Stack.Screen name="log-stool" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="log-meal" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="log-reflux" options={{ presentation: 'modal', headerShown: false }} />
        {/* gestureEnabled: false = no swipe-down to dismiss on iOS, so the
            user leaves Saved on purpose (CONTINUE or Undo). */}
        <Stack.Screen name="saved" options={{ presentation: 'modal', headerShown: false, gestureEnabled: false }} />
        {/* Development only (it redirects home in a release build). */}
        <Stack.Screen name="gallery" options={{ title: 'Component gallery' }} />
      </Stack>
    </ThemeProvider>
  );
}
