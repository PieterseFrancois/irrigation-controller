// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { isPosixRule, posixOffsetMin } from '@irrigation/api';
import { TIME_ZONES, findTimeZone, searchTimeZones, timeZoneLabel, utcLabel } from './timeZones';

const JULY = Date.parse('2026-07-01T12:00:00Z') / 1000;
const JANUARY = Date.parse('2026-01-15T12:00:00Z') / 1000;

describe('the time zone list', () => {
  it('has a readable rule for every zone, and no zone twice', () => {
    for (const zone of TIME_ZONES) {
      expect(isPosixRule(zone.posix), zone.name).toBe(true);
    }
    expect(new Set(TIME_ZONES.map((z) => z.name)).size).toBe(TIME_ZONES.length);
    expect(TIME_ZONES.length).toBeGreaterThanOrEqual(100);
  });

  it('knows Johannesburg by its name', () => {
    expect(findTimeZone('Africa/Johannesburg')?.posix).toBe('SAST-2');
    expect(findTimeZone('Nowhere/Land')).toBeUndefined();
  });
});

describe('labels', () => {
  it('writes an offset in hours, with minutes only when there are some', () => {
    expect(utcLabel(0)).toBe('UTC');
    expect(utcLabel(120)).toBe('UTC+2');
    expect(utcLabel(330)).toBe('UTC+5:30');
    expect(utcLabel(-180)).toBe('UTC-3');
    expect(utcLabel(-210)).toBe('UTC-3:30');
  });

  it('names a zone with its offset at that moment, so daylight saving shows', () => {
    const london = { name: 'Europe/London', posix: 'GMT0BST,M3.5.0/1,M10.5.0' };
    expect(timeZoneLabel(london, JANUARY)).toBe('London, UTC');
    expect(timeZoneLabel(london, JULY)).toBe('London, UTC+1');
    expect(timeZoneLabel({ name: 'Africa/Johannesburg', posix: 'SAST-2' }, JULY)).toBe(
      'Johannesburg, UTC+2',
    );
  });

  it('shows a name that is not in the list as a readable place', () => {
    expect(timeZoneLabel({ name: 'Asia/Some_Place', posix: 'XYZ-4' }, JULY)).toBe(
      'Some Place, UTC+4',
    );
  });
});

describe('searchTimeZones', () => {
  const offsets = (zones: { posix: string }[]) =>
    zones.map((z) => posixOffsetMin(z.posix, JANUARY));

  it('lists every zone from the west of UTC to the east, and by city within one offset', () => {
    const all = searchTimeZones('', JANUARY);
    expect(all).toHaveLength(TIME_ZONES.length);
    const list = offsets(all);
    expect(list).toEqual([...list].sort((a, b) => a - b));
    expect(list[0]).toBeLessThan(0);
    const plusTwo = all.filter((z) => posixOffsetMin(z.posix, JANUARY) === 120).map((z) => z.city);
    expect(plusTwo).toEqual([...plusTwo].sort((a, b) => a.localeCompare(b)));
  });

  it('finds cities that start with the text first, then others that contain it', () => {
    const found = searchTimeZones('lon', JANUARY).map((z) => z.city);
    expect(found[0]).toBe('London');
    expect(searchTimeZones('africa', JANUARY).every((z) => z.name.startsWith('Africa/'))).toBe(
      true,
    );
    expect(searchTimeZones('zzzz', JANUARY)).toEqual([]);
  });

  it('finds zones by their UTC offset, however it is typed', () => {
    for (const typed of ['UTC+2', 'utc +2', '+2', 'gmt+2', '+02:00']) {
      const found = searchTimeZones(typed, JANUARY);
      expect(found.length, typed).toBeGreaterThan(5);
      expect(new Set(offsets(found)), typed).toEqual(new Set([120]));
    }
    expect(new Set(offsets(searchTimeZones('+5:30', JANUARY)))).toEqual(new Set([330]));
    expect(new Set(offsets(searchTimeZones('-3', JANUARY)))).toEqual(new Set([-180]));
    expect(
      searchTimeZones('utc', JANUARY).every((z) => posixOffsetMin(z.posix, JANUARY) === 0),
    ).toBe(true);
  });

  it('follows daylight saving: London is UTC+1 in July, so it is found by +1 then', () => {
    expect(searchTimeZones('+1', JULY).map((z) => z.city)).toContain('London');
    expect(searchTimeZones('+1', JANUARY).map((z) => z.city)).not.toContain('London');
  });
});
