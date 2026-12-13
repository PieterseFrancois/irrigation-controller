// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { isPosixRule, posixOffsetMin } from './posix';

const utc = (iso: string): number => Date.parse(iso) / 1000;

describe('posixOffsetMin', () => {
  it('reads a zone with no daylight saving, turning the POSIX sign round', () => {
    expect(posixOffsetMin('SAST-2', utc('2026-07-01T00:00:00Z'))).toBe(120);
    expect(posixOffsetMin('<-03>3', utc('2026-07-01T00:00:00Z'))).toBe(-180);
    expect(posixOffsetMin('IST-5:30', utc('2026-07-01T00:00:00Z'))).toBe(330);
    expect(posixOffsetMin('UTC0', utc('2026-07-01T00:00:00Z'))).toBe(0);
  });

  it('applies northern daylight saving between its start and end', () => {
    const london = 'GMT0BST,M3.5.0/1,M10.5.0';
    expect(posixOffsetMin(london, utc('2026-01-15T12:00:00Z'))).toBe(0);
    expect(posixOffsetMin(london, utc('2026-07-01T12:00:00Z'))).toBe(60);
    // The last Sunday of March 2026 is the 29th. The clocks go forward at 01:00 UTC.
    expect(posixOffsetMin(london, utc('2026-03-29T00:59:59Z'))).toBe(0);
    expect(posixOffsetMin(london, utc('2026-03-29T01:00:00Z'))).toBe(60);
    // The last Sunday of October 2026 is the 25th. They go back at 01:00 UTC.
    expect(posixOffsetMin(london, utc('2026-10-25T00:59:59Z'))).toBe(60);
    expect(posixOffsetMin(london, utc('2026-10-25T01:00:00Z'))).toBe(0);
  });

  it('reads American rules, which start on the second Sunday of March', () => {
    const newYork = 'EST5EDT,M3.2.0,M11.1.0';
    expect(posixOffsetMin(newYork, utc('2026-01-15T12:00:00Z'))).toBe(-300);
    expect(posixOffsetMin(newYork, utc('2026-07-01T12:00:00Z'))).toBe(-240);
    // 8 March 2026 at 02:00 standard time is 07:00 UTC.
    expect(posixOffsetMin(newYork, utc('2026-03-08T06:59:59Z'))).toBe(-300);
    expect(posixOffsetMin(newYork, utc('2026-03-08T07:00:00Z'))).toBe(-240);
  });

  it('applies southern daylight saving, which spans the new year', () => {
    const sydney = 'AEST-10AEDT,M10.1.0,M4.1.0/3';
    expect(posixOffsetMin(sydney, utc('2026-01-15T12:00:00Z'))).toBe(660);
    expect(posixOffsetMin(sydney, utc('2026-07-01T12:00:00Z'))).toBe(600);
    expect(posixOffsetMin(sydney, utc('2026-12-15T12:00:00Z'))).toBe(660);
  });

  it('counts a rule it cannot read as UTC', () => {
    expect(posixOffsetMin('', utc('2026-07-01T00:00:00Z'))).toBe(0);
    expect(posixOffsetMin('nonsense', utc('2026-07-01T00:00:00Z'))).toBe(0);
  });
});

describe('isPosixRule', () => {
  it('tells a readable rule from one that is not', () => {
    expect(isPosixRule('SAST-2')).toBe(true);
    expect(isPosixRule('GMT0BST,M3.5.0/1,M10.5.0')).toBe(true);
    expect(isPosixRule('<+0545>-5:45')).toBe(true);
    expect(isPosixRule('nonsense')).toBe(false);
    expect(isPosixRule('')).toBe(false);
  });
});
