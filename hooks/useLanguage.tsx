// =============================================================================
// hooks/useLanguage.tsx: the language the app is in right now
// -----------------------------------------------------------------------------
//   <LanguageProvider>   wraps the app once (app/_layout.tsx)
//   useLanguage()        t() for the texts, the language, and the choice in Settings
//
// Works like hooks/useTheme.tsx: the choice is one word in the phone's secure
// storage, read before the first screen is drawn. Changing it only redraws the
// screens, so a half-filled form keeps its answers.
// =============================================================================
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { parseLanguageChoice, resolveLanguage, type Language, type LanguageChoice } from '@/lib/i18n/language';
import { makeT, type T } from '@/lib/i18n/translate';

/** The name the choice is saved under. */
export const LANGUAGE_KEY = 'loobly_language';

type LanguageValue = {
  language: Language;
  /** Finds a text: t('settings.title'). */
  t: T;
  choice: LanguageChoice;
  /** Shows the new choice straight away; false = it couldn't be saved for next time. */
  setChoice: (choice: LanguageChoice) => boolean;
};

const LanguageContext = createContext<LanguageValue>({
  language: 'en',
  t: makeT('en'),
  choice: 'system',
  setChoice: () => false,
});

/** The phone's first language, e.g. 'ga'. Can't be read: null, which means English. */
function readPhone(): string | null {
  try {
    return getLocales()[0].languageCode;
  } catch {
    return null;
  }
}

/** The saved choice. Can't be read (or nothing saved yet): match the phone. */
function readChoice(): LanguageChoice {
  try {
    return parseLanguageChoice(SecureStore.getItem(LANGUAGE_KEY));
  } catch {
    return 'system';
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState(readChoice); // read once, as the app starts
  const [phone, setPhone] = useState(readPhone);

  // Android doesn't restart an app when the phone's language changes, so look
  // again each time Loobly comes back to the front.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setPhone(readPhone());
    });
    return () => sub.remove();
  }, []);

  const setChoice = useCallback((next: LanguageChoice) => {
    setChoiceState(next); // the screen first
    try {
      SecureStore.setItem(LANGUAGE_KEY, next);
      return true;
    } catch {
      return false;
    }
  }, []);

  const language = resolveLanguage(choice, phone);
  const value = useMemo(() => ({ language, t: makeT(language), choice, setChoice }), [language, choice, setChoice]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** The language right now, and t() to find a text in it. */
export const useLanguage = (): LanguageValue => useContext(LanguageContext);
