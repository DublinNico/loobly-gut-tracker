// Heartburn rules (Stage 6, FR-03 #7). Pure functions, no database.
import { describe, expect, it } from '@jest/globals';

import {
  CHEST_PAIN_WARNING,
  EMPTY_REFLUX_FORM,
  EPISODE_SEVERITIES,
  hasRefluxRedFlag,
  hasUnsavedRefluxChoices,
  isRefluxTag,
  isSeverity,
  noHeartburn,
  REFLUX_TAGS,
  refluxFormOf,
  refluxSavedCopy,
  refluxTagsInGroup,
  sameRefluxForm,
  SEVERITY_LABEL,
  severityText,
  sortRefluxTags,
  toggleRefluxTag,
  toNewReflux,
  type RefluxForm,
  type RefluxTag,
} from '@/lib/reflux';
import { refluxEntryText } from '@/lib/today';

const NOW = new Date('2026-12-29T20:00:00.000Z');
const form = (severity: RefluxForm['severity'], tags: RefluxTag[] = []): RefluxForm => ({ severity, tags: new Set(tags) });

describe('severity (TC-FR03-01)', () => {
  it('1-5 have the CLAUDE.md words, in order', () => {
    expect(EPISODE_SEVERITIES.map((s) => SEVERITY_LABEL[s])).toEqual(['Mild', 'Annoying', 'Uncomfortable', 'Bad', 'Severe']);
  });

  it('only whole numbers 0-5 are severities (BVA: -1, 0, 5, 6)', () => {
    expect([-1, 0, 5, 6, 2.5].map(isSeverity)).toEqual([false, true, true, false, false]);
  });

  it('severityText: "No heartburn" for 0, number and word otherwise', () => {
    expect(severityText(0)).toBe('No heartburn');
    expect(severityText(3)).toBe('3 · Uncomfortable');
  });
});

describe('tags (TC-FR03-01)', () => {
  it('three groups, in wireframe order, with unique keys', () => {
    expect(refluxTagsInGroup('feel').map((t) => t.label)).toEqual([
      'Burning chest',
      'Sour taste',
      'Food coming up',
      'Burping',
      'Bloating',
      'Sore throat or cough',
      'Nausea',
      'Trouble swallowing',
      'Vomiting',
    ]);
    expect(refluxTagsInGroup('start').map((t) => t.label)).toEqual([
      'After eating',
      'Lying down',
      'Bending over',
      'Woke me up',
      'Stressed',
    ]);
    expect(refluxTagsInGroup('help').map((t) => t.label)).toEqual(['Antacid', 'Prescribed medicine', 'Water or milk', 'Nothing helped']);
    expect(new Set(REFLUX_TAGS.map((t) => t.key)).size).toBe(REFLUX_TAGS.length);
  });

  it('isRefluxTag guards text from the database; sortRefluxTags gives screen order', () => {
    expect(isRefluxTag('nausea')).toBe(true);
    expect(isRefluxTag('spicy')).toBe(false); // a meal tag, not a heartburn one
    expect(sortRefluxTags(['antacid', 'burping', 'stressed'])).toEqual(['burping', 'stressed', 'antacid']);
  });

  it('"Nothing helped" and the other "Anything help?" tags exclude each other; other groups are untouched', () => {
    let f = toggleRefluxTag(form(3, ['burping', 'antacid', 'water_milk']), 'nothing_helped', true);
    expect([...f.tags].sort()).toEqual(['burping', 'nothing_helped']);
    f = toggleRefluxTag(f, 'antacid', true);
    expect([...f.tags].sort()).toEqual(['antacid', 'burping']);
    f = toggleRefluxTag(f, 'antacid', false);
    expect([...f.tags]).toEqual(['burping']);
  });

  it('toggling never changes the original form', () => {
    const before = form(2, ['nausea']);
    toggleRefluxTag(before, 'burping', true);
    expect([...before.tags]).toEqual(['nausea']);
  });
});

describe('the form', () => {
  it('TC-FR03-01 toNewReflux needs a severity, and sorts the tags', () => {
    expect(() => toNewReflux(EMPTY_REFLUX_FORM, NOW)).toThrow();
    expect(toNewReflux(form(4, ['vomiting', 'burning_chest']), NOW)).toEqual({
      loggedAt: NOW,
      severity: 4,
      tags: ['burning_chest', 'vomiting'],
    });
  });

  it('TC-FR03-02 noHeartburn is severity 0 with no tags', () => {
    expect(noHeartburn(NOW)).toEqual({ loggedAt: NOW, severity: 0, tags: [] });
  });

  it('TC-FR03-02 a "No heartburn" entry opens as an empty form; an episode with its choices', () => {
    expect(refluxFormOf({ severity: 0, tags: [] })).toEqual(EMPTY_REFLUX_FORM);
    expect(refluxFormOf({ severity: 2, tags: ['burping'] })).toEqual(form(2, ['burping']));
  });

  it('unsaved choices and "changed anything?" (EP: empty / severity only / tags only)', () => {
    expect(hasUnsavedRefluxChoices(EMPTY_REFLUX_FORM)).toBe(false);
    expect(hasUnsavedRefluxChoices(form(1))).toBe(true);
    expect(hasUnsavedRefluxChoices(form(null, ['nausea']))).toBe(true);
    expect(sameRefluxForm(form(2, ['burping', 'nausea']), form(2, ['nausea', 'burping']))).toBe(true);
    expect(sameRefluxForm(form(2, ['burping']), form(3, ['burping']))).toBe(false);
    expect(sameRefluxForm(form(2, ['burping']), form(2, ['nausea']))).toBe(false);
  });
});

describe('red flags (TC-FR03-03)', () => {
  // Decision table: trouble swallowing x vomiting.
  it.each([
    [[], false],
    [['trouble_swallowing'], true],
    [['vomiting'], true],
    [['trouble_swallowing', 'vomiting'], true],
    [['nausea', 'burping', 'food_coming_up'], false],
  ] as [RefluxTag[], boolean][])('%j -> %s', (tags, expected) => {
    expect(hasRefluxRedFlag(tags)).toBe(expected);
  });
});

describe('the words', () => {
  it('TC-FR03-04 the chest-pain line is exactly the CLAUDE.md sentence', () => {
    expect(CHEST_PAIN_WARNING).toBe(
      "Chest pain with breathlessness, sweating, or pain spreading to your arm or jaw isn't heartburn. Call 112 or 999.",
    );
  });

  it('Saved: calm for an episode, a red flag says to read the card, "No heartburn" is upbeat', () => {
    expect(refluxSavedCopy(3, false).heading).toBe('Heartburn logged.');
    expect(refluxSavedCopy(5, true).heading).toBe('Logged.');
    expect(refluxSavedCopy(0, false).heading).toBe('No heartburn, saved.');
  });

  it('TC-FR12-01 a timeline row: severity and tags, or just "No heartburn"', () => {
    expect(refluxEntryText({ severity: 3, tags: ['burning_chest', 'antacid'] })).toEqual({
      title: 'Heartburn 3 · Uncomfortable',
      detail: 'Burning chest, Antacid',
    });
    expect(refluxEntryText({ severity: 1, tags: [] })).toEqual({ title: 'Heartburn 1 · Mild', detail: null });
    // Without its heading, the help tag still says what it means.
    expect(refluxEntryText({ severity: 3, tags: ['burning_chest', 'nothing_helped'] }).detail).toBe('Burning chest, Nothing helped');
    expect(refluxEntryText({ severity: 0, tags: [] })).toEqual({ title: 'No heartburn', detail: null });
  });
});
