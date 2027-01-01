// =============================================================================
// hooks/useTheme.tsx: which colour set the app uses right now
// -----------------------------------------------------------------------------
//   <AppearanceProvider>   wraps the app once (app/_layout.tsx)
//   useTheme()             the colours, the mode, and the choice in Settings
//   makeStyles(...)        StyleSheet.create for both modes
//
// The choice (Light, Dark, Match my phone) is one word in the phone's secure
// storage. It isn't health data, so it needs no place in the database, and it can be
// read before the first screen is drawn: no flash of the wrong colours.
// Changing it only redraws the screens, so a half-filled form keeps its answers.
// =============================================================================

import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';

import { parseChoice, resolveMode, type AppearanceChoice } from '@/lib/appearance';
import { palettes, scrims, type Palette, type ThemeMode } from '@/theme';

/** The name the choice is saved under. */
export const APPEARANCE_KEY = 'loobly_appearance';

type Theme = {
  mode: ThemeMode;
  colors: Palette;
  /** The dim layer behind pop-ups. */
  scrim: string;
  choice: AppearanceChoice;
  /** Shows the new choice straight away; false = it couldn't be saved for next time. */
  setChoice: (choice: AppearanceChoice) => boolean;
};

const ThemeContext = createContext<Theme>({
  mode: 'light',
  colors: palettes.light,
  scrim: scrims.light,
  choice: 'system',
  setChoice: () => false,
});

/** The phone's own parts (the clock, the keyboard) follow the choice too. */
function tellPhone(choice: AppearanceChoice): void {
  try {
    Appearance.setColorScheme(choice === 'system' ? 'auto' : choice);
  } catch {
    // Not on this platform: only the app's own screens change.
  }
}

/** The saved choice. Can't be read (or nothing saved yet): match the phone. */
function readChoice(): AppearanceChoice {
  let choice: AppearanceChoice = 'system';
  try {
    choice = parseChoice(SecureStore.getItem(APPEARANCE_KEY));
  } catch {
    // e.g. the web preview has no secure storage.
  }
  if (choice !== 'system') tellPhone(choice);
  return choice;
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState(readChoice); // read once, as the app starts
  const mode = resolveMode(choice, useColorScheme()); // follows the phone live

  const setChoice = useCallback((next: AppearanceChoice) => {
    setChoiceState(next); // the screen first
    tellPhone(next);
    try {
      SecureStore.setItem(APPEARANCE_KEY, next);
      return true;
    } catch {
      return false;
    }
  }, []);

  const theme = useMemo(
    () => ({ mode, colors: palettes[mode], scrim: scrims[mode], choice, setChoice }),
    [mode, choice, setChoice],
  );
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

/** The colours to draw with right now. */
export const useTheme = (): Theme => useContext(ThemeContext);

/**
 * StyleSheet.create for both modes. Returns a hook:
 *   const useStyles = makeStyles((colors) => ({ box: { backgroundColor: colors.card } }));
 *   ...in the component:  const styles = useStyles();
 * Both sheets are made once, so switching mode only picks the other one.
 */
type AnyStyles = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<S extends AnyStyles>(create: (colors: Palette, scrim: string) => S & AnyStyles): () => Readonly<S> {
  const sheets = {
    light: StyleSheet.create<S>(create(palettes.light, scrims.light)),
    dark: StyleSheet.create<S>(create(palettes.dark, scrims.dark)),
  };
  return function useStyles() {
    return sheets[useTheme().mode];
  };
}
