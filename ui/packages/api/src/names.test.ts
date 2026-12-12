// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { checkName, tidyName } from './names';
import { NameInvalidReason } from './types';

describe('tidyName', () => {
  it('trims and collapses spaces, and changes nothing else', () => {
    expect(tidyName('  Front   lawn  ')).toBe('Front lawn');
    expect(tidyName('Épine (north)')).toBe('Épine (north)');
  });
});

describe('checkName', () => {
  it('accepts letters with accents, digits, spaces and the allowed punctuation', () => {
    for (const name of [
      'Front lawn',
      'Épine hedge',
      "Dad's patch",
      'Bed 12',
      'Pots & herbs',
      'North/south',
      'A.B-C (d)',
    ]) {
      expect(checkName(name)).toEqual({ ok: true, name });
    }
  });

  it('returns the tidied name', () => {
    expect(checkName('  Front   lawn ')).toEqual({ ok: true, name: 'Front lawn' });
  });

  it('refuses nothing at all, and only spaces', () => {
    expect(checkName('')).toEqual({ ok: false, reason: NameInvalidReason.Empty });
    expect(checkName('    ')).toEqual({ ok: false, reason: NameInvalidReason.Empty });
  });

  it('refuses a name that is too long, by its tidied length', () => {
    expect(checkName('a'.repeat(24)).ok).toBe(true);
    expect(checkName('a'.repeat(25))).toEqual({ ok: false, reason: NameInvalidReason.TooLong });
    expect(checkName('a'.repeat(24) + '   ').ok).toBe(true);
    expect(checkName('abc', 2)).toEqual({ ok: false, reason: NameInvalidReason.TooLong });
  });

  it('refuses other characters and never alters them away', () => {
    for (const name of ['Bed <1>', 'Rose; bed', 'Smile 🙂', 'Tab\there', 'a_b']) {
      expect(checkName(name)).toEqual({ ok: false, reason: NameInvalidReason.InvalidCharacter });
    }
  });
});
