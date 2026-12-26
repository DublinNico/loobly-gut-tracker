// Unit tests for oneParam (EP: missing, empty, blank, repeated, valid).
import { describe, expect, it } from '@jest/globals';

import { oneParam } from '@/lib/params';

describe('oneParam', () => {
  it.each([
    ['missing', undefined, null],
    ['empty', '', null],
    ['blank', '   ', null],
    ['repeated (array)', ['a', 'b'], null],
    ['valid', 'abc-123', 'abc-123'],
    ['valid with spaces around', ' abc ', 'abc'],
  ])('TC-FR01-10 %s -> %p', (_name, value, expected) => {
    expect(oneParam(value as string | string[] | undefined)).toBe(expected);
  });
});
