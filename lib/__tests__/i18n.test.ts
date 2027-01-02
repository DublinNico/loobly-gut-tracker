// Unit tests: the language files and the rules for picking a text (EN-06).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';
import ts from 'typescript';

import { en } from '@/lib/i18n/en';
import { parseLanguageChoice, resolveLanguage, type Language } from '@/lib/i18n/language';
import { joinList, makeT, pluralForm, TEXTS, type TextKey } from '@/lib/i18n/translate';

const FORMS = ['one', 'two', 'few', 'many', 'other'];
const isPlural = (node: object) => 'one' in node && 'other' in node;

/** Every text or plural, by its path. O(n) for n texts. */
function entries(node: unknown, path = ''): [string, string | Record<string, string>][] {
  if (typeof node === 'string' || isPlural(node as object)) return [[path, node as string]];
  return Object.entries(node as object).flatMap(([key, child]) => entries(child, path ? `${path}.${key}` : key));
}
const words = (entry: string | Record<string, string>) => (typeof entry === 'string' ? [entry] : Object.values(entry));
/** The {words} a text needs filled in. */
const gaps = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const ROOT = join(__dirname, '..', '..');
/** The app's own code files: no tests, language files or developer tools. */
function codeFiles(folder: string): string[] {
  return readdirSync(join(ROOT, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = `${folder}/${entry.name}`;
    if (entry.isDirectory()) return ['__tests__', 'i18n', 'gallery'].includes(entry.name) ? [] : codeFiles(path);
    return /\.tsx?$/.test(path) && !['app/gallery.tsx', 'app/+html.tsx'].includes(path) ? [path] : [];
  });
}
/** Never translated: the app's name, and a button only developers see. */
const NOT_TRANSLATED = ['Loobly', 'Component gallery', 'Component gallery (dev only)'];
/** Words written straight into a file's code: text in JSX, or a string that reads like a phrase. O(n). */
function hardCoded(path: string, code: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    // Errors for developers, file names and types aren't shown to anyone.
    if (ts.isThrowStatement(node) || ts.isImportDeclaration(node) || ts.isLiteralTypeNode(node)) return;
    if (ts.isNewExpression(node) && node.expression.getText().endsWith('Error')) return;
    if (ts.isJsxText(node) && /\p{L}{2}/u.test(node.text)) found.push(node.text.trim());
    const text = ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node) ? node.text : '';
    if (/^\p{Lu}\p{Ll}|\p{L}{2} \p{L}|\p{L}{2} $|^ \p{L}{2}/u.test(text) && !/^Nunito_/.test(text)) found.push(text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return found.filter((text) => !NOT_TRANSLATED.includes(text));
}

describe('Which language', () => {
  it.each([
    ['system', 'ga', 'ga'],
    ['system', 'en', 'en'],
    ['system', 'fr', 'en'],
    ['system', null, 'en'],
    ['ga', 'en', 'ga'],
    ['en', 'ga', 'en'],
  ] as const)('TC-EN06-01 choice %s on a phone in %s: %s', (choice, phone, expected) => {
    expect(resolveLanguage(choice, phone)).toBe(expected);
  });

  it.each([null, undefined, '', 'fr', 'GA', '{"a":1}'])('TC-EN06-02 a saved choice of %p matches the phone', (saved) => {
    expect(parseLanguageChoice(saved)).toBe('system');
  });

  it('TC-EN06-02 a good saved choice is kept', () => {
    expect(['ga', 'en', 'system'].map(parseLanguageChoice)).toEqual(['ga', 'en', 'system']);
  });
});

describe('Plurals', () => {
  it.each([
    [0, 'other', 'other'],
    [1, 'one', 'one'],
    [2, 'two', 'other'],
    [3, 'few', 'other'],
    [6, 'few', 'other'],
    [7, 'many', 'other'],
    [10, 'many', 'other'],
    [11, 'other', 'other'],
    [21, 'other', 'other'],
  ])('TC-EN06-03 %i is "%s" in Irish and "%s" in English', (n, irish, english) => {
    expect(pluralForm('ga', n)).toBe(irish);
    expect(pluralForm('en', n)).toBe(english);
  });
});

describe('The language files', () => {
  const english = entries(TEXTS.en);
  const irish = new Map(entries(TEXTS.ga));

  it('TC-EN06-04 both have exactly the same texts', () => {
    expect([...irish.keys()].sort()).toEqual(english.map(([key]) => key).sort());
  });

  it.each(english)('TC-EN06-04 %s: no blanks, and the same words to fill in', (key, text) => {
    const other = irish.get(key)!;
    for (const w of [...words(text), ...words(other)]) expect(w.trim()).not.toBe('');
    const needed = gaps(words(text).at(-1)!);
    for (const entry of [text, other]) {
      // For one, the words may say it without the number: "The glass logged today".
      const forOne = typeof entry === 'string' ? null : entry.one;
      for (const w of words(entry)) {
        expect(w === forOne ? [...new Set([...gaps(w), 'count'])].sort() : gaps(w)).toEqual(needed);
      }
    }
  });

  it('TC-EN06-04 every Irish plural has all five forms', () => {
    const plurals = [...irish.values()].filter((entry) => typeof entry !== 'string');
    expect(plurals.length).toBeGreaterThan(0);
    for (const plural of plurals) expect(Object.keys(plural).sort()).toEqual([...FORMS].sort());
  });
});

describe('No words written into the code', () => {
  it.each(['app', 'components', 'hooks', 'lib'].flatMap(codeFiles))('TC-EN06-09 %s', (path) => {
    expect(hardCoded(path, readFileSync(join(ROOT, path), 'utf8'))).toEqual([]);
  });

  it.each([
    ['<Text>Hello</Text>', 'Hello'],
    ['<Button label="Save" />', 'Save'],
    ['const text = `${n} glasses left`;', ' glasses left'],
    ["const text = 'nothing logged yet';", 'nothing logged yet'],
  ])('TC-EN06-09 the check finds the words in %s', (code, words) => {
    expect(hardCoded('x.tsx', code)).toEqual([words]);
  });
});

describe('Safety wording', () => {
  it.each(['en', 'ga'] as const)('TC-EN06-10 the chest pain card says 112 and 999 in %s', (language) => {
    const t = makeT(language);
    for (const text of [t('safety.chestPain.title'), t('safety.chestPain.message')]) for (const number of ['112', '999']) expect(text).toContain(number);
  });

  it('TC-EN06-10 every safety text is on the two-check list, and nothing else is', () => {
    const list = readFileSync(join(ROOT, 'docs/translations.md'), 'utf8').split('## Safety wording')[1].split('\n## ')[0];
    const listed = [...list.matchAll(/^\| `(safety\.[\w.]+)`/gm)].map((m) => m[1]).sort();
    expect(listed).toEqual(entries(en.safety, 'safety').map(([key]) => key).sort());
  });

  it('TC-EN06-10 every other group of texts is on the approval list', () => {
    const list = readFileSync(join(ROOT, 'docs/translations.md'), 'utf8').split('## Everything else')[1];
    for (const group of Object.keys(en)) if (group !== 'safety') expect(list).toContain(`| \`${group}\``);
  });
});

describe('t()', () => {
  it.each<[Language, TextKey, string]>([
    ['en', 'tabs.today', 'Today'],
    ['ga', 'tabs.today', 'Inniu'],
  ])('TC-EN06-05 finds a text in %s', (language, key, expected) => {
    expect(makeT(language)(key)).toBe(expected);
  });

  it('TC-EN06-05 fills in the number and picks the plural', () => {
    expect([1, 2].map((count) => makeT('en')('streak.days', { count }))).toEqual(['1 day', '2 days']);
    expect(makeT('ga')('streak.days', { count: 7 })).toBe('7 lá');
  });

  it('TC-EN06-05 half hours are never "one"', () => {
    expect([1, 7.5].map((count) => makeT('ga')('checkIn.hoursSpoken', { count }))).toEqual(['1 uair codlata', '7.5 uair codlata']);
  });

  it.each([
    [[], '', ''],
    [['a'], 'a', 'a'],
    [['a', 'b'], 'a and b', 'a agus b'],
    [['a', 'b', 'c'], 'a, b and c', 'a, b agus c'],
  ])('TC-EN06-05 a list of %j', (list, english, irish) => {
    expect(joinList(makeT('en'), list)).toBe(english);
    expect(joinList(makeT('ga'), list)).toBe(irish);
  });

  it('TC-EN06-05 a missing value leaves its gap showing and never crashes', () => {
    expect(makeT('ga')('streak.days')).toBe('{count} lá');
  });
});
