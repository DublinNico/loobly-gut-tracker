// Unit tests for the Log stool form rules (lib/stool.ts).
import { describe, expect, it } from '@jest/globals';

import { makeT } from '@/lib/i18n/translate';
import { EMPTY_STOOL_FORM, NO_SYMPTOMS, hasRedFlag, hasUnsavedChoices, leaveDecision, savedCopy, toNewStool, type BristolType, type StoolForm } from '@/lib/stool';

const t = makeT('en');

const NOW = new Date('2026-12-24T10:00:00.000Z');

describe('hasRedFlag (decision table: blood x black)', () => {
  it.each([
    [false, false, false],
    [true, false, true],
    [false, true, true],
    [true, true, true],
  ])('TC-FR17-01 blood=%s black=%s -> GP card %s', (blood, black, expected) => {
    expect(hasRedFlag({ ...NO_SYMPTOMS, blood, black })).toBe(expected);
  });

  it('other symptoms alone are not red flags', () => {
    expect(hasRedFlag({ straining: true, pain: true, urgency: true, mucus: true, blood: false, black: false })).toBe(false);
  });
});

describe('toNewStool', () => {
  const picked: StoolForm = { bristolType: 4, symptoms: { ...NO_SYMPTOMS, pain: true } };

  it('TC-FR01-02 SAVE with a type gives a passed entry at the given time', () => {
    expect(toNewStool(picked, true, NOW)).toEqual({
      passed: true,
      bristolType: 4,
      loggedAt: NOW,
      symptoms: { ...NO_SYMPTOMS, pain: true },
    });
  });

  it('TC-FR01-03 SAVE without a type is refused', () => {
    expect(() => toNewStool(EMPTY_STOOL_FORM, true, NOW)).toThrow('Pick a Bristol type');
  });

  it('TC-FR01-05 nothing passed drops any picked type but keeps symptoms', () => {
    const entry = toNewStool({ ...picked, symptoms: { ...NO_SYMPTOMS, straining: true } }, false, NOW);
    expect(entry).toEqual({ passed: false, loggedAt: NOW, symptoms: { ...NO_SYMPTOMS, straining: true } });
    expect('bristolType' in entry).toBe(false);
  });

  it('TC-FR01-05 nothing passed works with an empty form', () => {
    expect(toNewStool(EMPTY_STOOL_FORM, false, NOW).passed).toBe(false);
  });

  it('copies the symptoms, so later form changes cannot alter a saved entry', () => {
    const form: StoolForm = { bristolType: 3, symptoms: { ...NO_SYMPTOMS } };
    const entry = toNewStool(form, true, NOW);
    form.symptoms.blood = true;
    expect(entry.symptoms.blood).toBe(false);
  });
});

describe('savedCopy', () => {
  it.each<[BristolType, string]>([
    [1, 'Type 1 is on the hard side.'],
    [2, 'Type 2 is on the hard side.'],
    [3, 'Type 3 is in the healthy range.'],
    [4, 'Type 4 is in the healthy range.'],
    [5, 'Type 5 is a bit soft.'],
    [6, 'Type 6 is on the loose side.'],
    [7, 'Type 7 is on the loose side.'],
  ])('TC-FR01-06 type %i says "%s"', (type, message) => {
    expect(savedCopy(t, { passed: true, bristolType: type }, false)).toEqual({ heading: 'Nice one!', message });
  });

  it('TC-FR01-06 nothing passed still gets thanks', () => {
    expect(savedCopy(t, { passed: false, bristolType: null }, false).message).toBe(
      'Trying still counts, so thanks for logging it.',
    );
  });

  it('TC-FR17-01 after a red flag the heading is calm, not cheering', () => {
    expect(savedCopy(t, { passed: true, bristolType: 4 }, true).heading).toBe('Logged.');
  });

  it('TC-FR01-06 never uses diagnosis words, and every message is a full sentence', () => {
    const all = ([1, 2, 3, 4, 5, 6, 7] as BristolType[]).map((type) => savedCopy(t, { passed: true, bristolType: type }, false).message);
    all.push(savedCopy(t, { passed: false }, false).message);
    for (const m of all) {
      expect(m).toMatch(/^[A-Z].*\.$/);
      expect(m).not.toMatch(/constipat|diarrh|disease|IBS|cancer|you have/i);
    }
  });
});

describe('hasUnsavedChoices (when leaving asks "Discard this log?")', () => {
  it('TC-EN03-04 an untouched form has nothing to lose', () => {
    expect(hasUnsavedChoices(EMPTY_STOOL_FORM)).toBe(false);
  });

  it.each([1, 4, 7] as BristolType[])('TC-EN03-04 Type %s picked (BVA: 1, middle, 7) -> unsaved', (t) => {
    expect(hasUnsavedChoices({ ...EMPTY_STOOL_FORM, bristolType: t })).toBe(true);
  });

  it.each(Object.keys(NO_SYMPTOMS) as (keyof typeof NO_SYMPTOMS)[])(
    'TC-EN03-04 only %s ticked -> unsaved',
    (key) => {
      expect(hasUnsavedChoices({ bristolType: null, symptoms: { ...NO_SYMPTOMS, [key]: true } })).toBe(true);
    },
  );

  it('TC-EN03-04 a form pre-filled by Undo counts as unsaved', () => {
    expect(hasUnsavedChoices({ bristolType: 6, symptoms: { ...NO_SYMPTOMS, urgency: true } })).toBe(true);
  });
});

describe('leaveDecision (decision table: what X / Back does on Log stool)', () => {
  const base = { unsavedChoices: false, prefilled: false, saving: false, saved: false, discarding: false };
  it.each([
    ['untouched new form', {}, 'leave'],
    ['type or symptom picked', { unsavedChoices: true }, 'ask'],
    ['Undo pre-fill (even if it looks empty)', { prefilled: true }, 'ask'],
    ['save running, untouched-looking form', { saving: true }, 'wait'],
    ['save running with choices', { saving: true, unsavedChoices: true }, 'wait'],
    ['save finished', { saving: true, saved: true, unsavedChoices: true }, 'leave'],
    ['Discard chosen', { discarding: true, unsavedChoices: true }, 'leave'],
  ] as const)('TC-EN03-04 %s -> %s', (_name, overrides, expected) => {
    expect(leaveDecision({ ...base, ...overrides })).toBe(expected);
  });
});