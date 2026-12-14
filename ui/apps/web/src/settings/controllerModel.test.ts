// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { ClockSource } from '@irrigation/api';
import {
  clockFields,
  clockSourceText,
  momentFromFields,
  controllerClock,
  lastHeardText,
  deviceZoneNote,
  signalQuality,
  uptimeText,
} from './controllerModel';

const at = (iso: string): number => Date.parse(iso) / 1000;

describe('controllerClock', () => {
  it('shows the controller time in its own zone, not the devices', () => {
    // 12:32 UTC on Tuesday 8 December 2026 is 14:32 in South Africa.
    expect(controllerClock(at('2026-12-08T12:32:00Z'), 'SAST-2')).toEqual({
      time: '14:32',
      date: 'Tue 8 Dec',
    });
  });

  it('moves to the next day when the zone is ahead of UTC', () => {
    expect(controllerClock(at('2026-12-08T23:30:00Z'), 'SAST-2')).toEqual({
      time: '01:30',
      date: 'Wed 9 Dec',
    });
  });

  it('follows daylight saving', () => {
    expect(controllerClock(at('2026-07-01T12:00:00Z'), 'GMT0BST,M3.5.0/1,M10.5.0').time).toBe(
      '13:00',
    );
  });
});

describe('lastHeardText', () => {
  it('counts up in seconds, minutes and hours', () => {
    expect(lastHeardText(1000, undefined)).toBe('Not heard from yet');
    expect(lastHeardText(1002, 1000)).toBe('Last heard just now');
    expect(lastHeardText(1012, 1000)).toBe('Last heard 12 seconds ago');
    expect(lastHeardText(1060, 1000)).toBe('Last heard 1 minute ago');
    expect(lastHeardText(1000 + 5 * 60, 1000)).toBe('Last heard 5 minutes ago');
    expect(lastHeardText(1000 + 3600, 1000)).toBe('Last heard 1 hour ago');
  });
});

describe('signalQuality', () => {
  it('gives bars and a word, stronger signal first', () => {
    expect(signalQuality(-45)).toEqual({ bars: 4, label: 'Excellent signal' });
    expect(signalQuality(-58)).toEqual({ bars: 3, label: 'Good signal' });
    expect(signalQuality(-67)).toEqual({ bars: 2, label: 'Fair signal' });
    expect(signalQuality(-85)).toEqual({ bars: 1, label: 'Weak signal' });
  });
});

describe('uptimeText', () => {
  it('uses the two largest units', () => {
    expect(uptimeText(20)).toBe('Under a minute');
    expect(uptimeText(12 * 60)).toBe('12 min');
    expect(uptimeText(5 * 3600 + 12 * 60)).toBe('5 hours 12 min');
    expect(uptimeText(86400 + 3600)).toBe('1 day 1 hour');
    expect(uptimeText(3 * 86400 + 4 * 3600)).toBe('3 days 4 hours');
  });
});

describe('deviceZoneNote', () => {
  const now = at('2026-12-08T12:00:00Z');

  it('says nothing when the device and the controller keep the same time', () => {
    expect(deviceZoneNote('SAST-2', { name: 'Africa/Johannesburg', offsetMin: 120 }, now)).toBe(
      undefined,
    );
  });

  it('says how far behind or ahead the device is, and that schedules use the controller time', () => {
    expect(deviceZoneNote('SAST-2', { name: 'Europe/London', offsetMin: 0 }, now)).toBe(
      'Your device is on London time, 2 hours behind. Schedule times are always the controller time shown here.',
    );
    expect(deviceZoneNote('SAST-2', { name: 'Asia/Kolkata', offsetMin: 330 }, now)).toContain(
      '3 hours 30 minutes ahead',
    );
    expect(
      deviceZoneNote('SAST-2', { name: 'America/Argentina/Buenos_Aires', offsetMin: -180 }, now),
    ).toContain('Buenos Aires time, 5 hours behind');
  });
});

describe('setting the time by hand', () => {
  it('shows the controllers own date and time as input values', () => {
    expect(clockFields(at('2026-12-08T12:32:00Z'), 'SAST-2')).toEqual({
      date: '2026-12-08',
      time: '14:32',
    });
    expect(clockFields(at('2026-12-31T23:30:00Z'), 'SAST-2')).toEqual({
      date: '2027-01-01',
      time: '01:30',
    });
  });

  it('turns a typed date and time back into the right moment, in the controllers zone', () => {
    expect(momentFromFields('2026-12-08', '14:32', 'SAST-2')).toBe(at('2026-12-08T12:32:00Z'));
    expect(momentFromFields('2026-07-01', '13:00', 'GMT0BST,M3.5.0/1,M10.5.0')).toBe(
      at('2026-07-01T12:00:00Z'),
    );
  });

  it('round trips for any moment', () => {
    const moment = at('2026-09-14T07:45:00Z');
    const f = clockFields(moment, 'AEST-10AEDT,M10.1.0,M4.1.0/3');
    expect(momentFromFields(f.date, f.time, 'AEST-10AEDT,M10.1.0,M4.1.0/3')).toBe(moment);
  });

  it('gives nothing for a missing or impossible date or time', () => {
    expect(momentFromFields('', '14:32', 'SAST-2')).toBeUndefined();
    expect(momentFromFields('2026-12-08', '', 'SAST-2')).toBeUndefined();
    expect(momentFromFields('2026-02-30', '14:32', 'SAST-2')).toBeUndefined();
    expect(momentFromFields('2026-12-08', '25:00', 'SAST-2')).toBeUndefined();
  });
});

describe('clockSourceText', () => {
  it('says where the time comes from, and what it means', () => {
    expect(clockSourceText(ClockSource.Network)).toEqual({
      value: 'Network time',
      note: 'Set automatically from the network',
    });
    expect(clockSourceText(ClockSource.Rtc).value).toBe('Backup clock');
    expect(clockSourceText(ClockSource.Manual).value).toBe('Set by hand');
    expect(clockSourceText(ClockSource.NotSet).note).toContain('Schedules wait');
  });
});
