// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  addMonths,
  daysInMonth,
  fullDateLabel,
  isoDate,
  longDateLabel,
  monthGrid,
  monthLabel,
  parseIso,
  shortDateLabel,
} from './calendar';

describe('parseIso', () => {
  it('reads a real date, and refuses one that is not', () => {
    expect(parseIso('2026-12-13')).toEqual({ year: 2026, month: 12, day: 13 });
    expect(parseIso('2026-02-30')).toBeUndefined();
    expect(parseIso('2026-13-01')).toBeUndefined();
    expect(parseIso('2026-1-1')).toBeUndefined();
    expect(parseIso('')).toBeUndefined();
  });

  it('writes a date back the way it reads', () => {
    expect(isoDate(2026, 3, 5)).toBe('2026-03-05');
  });
});

describe('monthGrid', () => {
  it('starts the week on Monday, with empty cells before the first and after the last', () => {
    const weeks = monthGrid(2026, 12); // 1 December 2026 is a Tuesday
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0]?.map((c) => c?.day)).toEqual([undefined, 1, 2, 3, 4, 5, 6]);
    const last = weeks[weeks.length - 1]!;
    expect(last.map((c) => c?.day)).toEqual([28, 29, 30, 31, undefined, undefined, undefined]);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
  });

  it('puts a month that starts on a Monday in the first column, and a leap day in February', () => {
    expect(monthGrid(2026, 6)[0]?.[0]?.day).toBe(1); // 1 June 2026 is a Monday
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2027, 2)).toBe(28);
    expect(monthGrid(2028, 2).flat().filter(Boolean)).toHaveLength(29);
  });

  it('gives each cell its full date', () => {
    expect(monthGrid(2026, 12)[0]?.[1]?.iso).toBe('2026-12-01');
  });
});

describe('addMonths', () => {
  it('moves across years in both directions', () => {
    expect(addMonths(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(addMonths(2026, 5, 20)).toEqual({ year: 2028, month: 1 });
    expect(addMonths(2026, 3, -15)).toEqual({ year: 2024, month: 12 });
  });
});

describe('labels', () => {
  it('names a month and a date in words', () => {
    expect(monthLabel(2026, 12)).toBe('December 2026');
    expect(longDateLabel('2026-12-12')).toBe('Saturday 12 December');
    expect(shortDateLabel('2026-12-12')).toBe('Saturday 12 Dec');
    expect(fullDateLabel('2026-12-13')).toBe('Sunday 13 December 2026');
    expect(longDateLabel('nonsense')).toBe('');
  });
});
