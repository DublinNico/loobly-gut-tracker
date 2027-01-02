// =============================================================================
// lib/i18n/language.ts: which language Loobly is in (pure logic)
// -----------------------------------------------------------------------------
// The choice in Settings wins. Until there is one: the phone's language if it's
// Irish or English, otherwise English. Reading the phone and saving the choice
// happen in hooks/useLanguage.tsx.
// =============================================================================

/** Language codes as phones use them: 'ga' is Irish. */
export type Language = 'en' | 'ga';

/** In the order Settings lists them. 'system' = match the phone, the default. */
export const LANGUAGE_CHOICES = ['ga', 'en', 'system'] as const;
export type LanguageChoice = (typeof LANGUAGE_CHOICES)[number];

/** Never translated, so anyone can find their own language. */
export const LANGUAGE_NAME: Record<Language, string> = { ga: 'Gaeilge', en: 'English' };

/** The saved text as a choice. Nothing saved, or anything unexpected: match the phone. O(1). */
export function parseLanguageChoice(saved: string | null | undefined): LanguageChoice {
  return LANGUAGE_CHOICES.find((c) => c === saved) ?? 'system';
}

/** The language to show. `phone` = the phone's first language, e.g. 'ga' or 'fr'. O(1). */
export function resolveLanguage(choice: LanguageChoice, phone: string | null | undefined): Language {
  if (choice !== 'system') return choice;
  return phone === 'ga' ? 'ga' : 'en';
}
