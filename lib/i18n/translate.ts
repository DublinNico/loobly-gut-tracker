// =============================================================================
// lib/i18n/translate.ts: finds a text in the right language (pure logic)
// -----------------------------------------------------------------------------
//   const t = makeT('ga');
//   t('tabs.today')                  'Inniu'
//   t('streak.days', { count: 3 })   '3 lá'
//
// In a screen, get t from useLanguage(). Functions in lib/ take it as their first
// argument, so they stay pure and are worked out again when the language changes.
// =============================================================================
import { en } from '@/lib/i18n/en';
import { ga } from '@/lib/i18n/ga';
import type { Language } from '@/lib/i18n/language';

export type PluralForm = 'one' | 'two' | 'few' | 'many' | 'other';
/** A text that changes with a number. English uses two of the forms. */
type Plural = { one: string; other: string } & Partial<Record<PluralForm, string>>;

/** English's shape, with any words in it. Every plural needs all five forms. */
type SameTexts<E> = E extends string
  ? string
  : E extends Plural
    ? Record<PluralForm, string>
    : { readonly [K in keyof E]: SameTexts<E[K]> };
export type Texts = SameTexts<typeof en>;

/** Every key as one path: 'tabs.today' | 'streak.days' | ... */
type KeyOf<E> = {
  [K in keyof E & string]: E[K] extends string | Plural ? K : `${K}.${KeyOf<E[K]>}`;
}[keyof E & string];
export type TextKey = KeyOf<typeof en>;

/** What fills the {words} in a text. `count` also picks the plural. */
export type Values = Readonly<Record<string, string | number>>;
export type T = (key: TextKey, values?: Values) => string;

export const TEXTS: Record<Language, unknown> = { en, ga };

/** Which plural form `n` takes. Irish: 1, 2, 3 to 6, 7 to 10, and the rest (0 and 11 up). O(1). */
export function pluralForm(language: Language, n: number): PluralForm {
  if (!Number.isInteger(n)) return 'other'; // 7.5 hours
  if (n === 1) return 'one';
  if (language === 'en') return 'other';
  if (n === 2) return 'two';
  if (n >= 3 && n <= 6) return 'few';
  if (n >= 7 && n <= 10) return 'many';
  return 'other';
}

/** '{count} days' with { count: 3 } -> '3 days'. A value that's missing leaves its {word} showing. O(length). */
function fill(text: string, values: Values): string {
  return text.replace(/\{(\w+)\}/g, (gap, name: string) => String(values[name] ?? gap));
}

/** The t() for one language. */
export function makeT(language: Language): T {
  return (key, values = {}) => {
    // Every key exists in both languages: TypeScript checks it.
    const found = key.split('.').reduce((group, part) => (group as Record<string, unknown>)[part], TEXTS[language]) as string | Plural;
    const text = typeof found === 'string' ? found : (found[pluralForm(language, Number(values.count))] ?? found.other);
    return fill(text, values);
  };
}

/** ["a", "b", "c"] -> "a, b and c". O(n). */
export function joinList(t: T, words: readonly string[]): string {
  if (words.length < 2) return words.join('');
  return t('common.and', { first: words.slice(0, -1).join(', '), last: words[words.length - 1] });
}
