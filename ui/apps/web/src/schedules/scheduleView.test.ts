// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  RepeatType,
  SourceSwitching,
  type RunningItem,
  type Schedule,
  type Source,
} from '@irrigation/api';
import { StatusKind, daysSpoken, scheduleView, type ViewContext } from './scheduleView';

const NOW = Date.UTC(2026, 11, 8, 12, 0) / 1000;
const at = (d: number, h: number, mi = 0) => Date.UTC(2026, 11, d, h, mi) / 1000;
const source = (id: 1 | 2, name: string, colour: string): Source => ({
  id,
  name,
  icon: 'Droplet',
  colour,
  switching: SourceSwitching.Automatic,
  flowMeter: false,
  rev: 1,
});
const ctx = (over: Partial<ViewContext> = {}): ViewContext => ({
  nowSec: NOW,
  posix: 'UTC0',
  dualSource: true,
  sources: new Map([
    [1, source(1, 'Mains', '#9dd3ff')],
    [2, source(2, 'Recycled', '#d4f26b')],
  ]),
  running: [],
  ...over,
});
const schedule = (over: Partial<Schedule> = {}): Schedule => ({
  id: 1,
  name: 'Back lawns',
  startTime: '05:00',
  repeat: { type: RepeatType.Weekly, days: [false, true, false, true, false, true, false] },
  sourceId: 2,
  zones: [
    { zoneId: 10, durationSec: 1200 },
    { zoneId: 11, durationSec: 1200 },
    { zoneId: 12, durationSec: 600 },
  ],
  zonesAtOnce: 1,
  rev: 1,
  nextRunAt: at(10, 5, 0),
  ...over,
});

describe('a seasonal schedule', () => {
  const summer = { start: { month: 10, day: 1 }, end: { month: 3, day: 31 } };
  it('shows its season and the next run while it is in season', () => {
    const v = scheduleView(schedule({ season: summer }), ctx());
    expect(v.season).toBe('1 Oct to 31 Mar');
    expect(v.status.kind).toBe(StatusKind.Next);
  });
  it('says when it starts again while it is out of season', () => {
    const winter = { start: { month: 4, day: 1 }, end: { month: 9, day: 30 } };
    const v = scheduleView(schedule({ season: winter }), ctx());
    expect(v.status).toEqual({ kind: StatusKind.OutOfSeason, text: 'Starts 1 Apr' });
  });
  it('has no season note when it runs all year', () => {
    expect(scheduleView(schedule(), ctx()).season).toBeUndefined();
  });
});

describe('a schedule card', () => {
  it('says the time, the name, the days, the source, the zones and the next run', () => {
    const v = scheduleView(schedule(), ctx());
    expect(v).toMatchObject({
      time: '05:00',
      name: 'Back lawns',
      on: true,
      summary: '3 zones, 50 min',
      source: { id: 2, name: 'Recycled', colour: '#d4f26b' },
      status: { kind: StatusKind.Next, text: 'Thursday 05:00' },
    });
    expect(v.repeat).toEqual({
      kind: 'Days',
      days: [false, true, false, true, false, true, false],
    });
  });

  it('says a one-time schedule as its date, and leaves the source out when there is only one', () => {
    const v = scheduleView(
      schedule({
        repeat: { type: RepeatType.Once, date: '2026-12-12', bypass: false },
        nextRunAt: at(12, 7),
      }),
      ctx({ dualSource: false }),
    );
    expect(v.repeat).toEqual({ kind: 'Once', label: 'Once, Sat 12 Dec' });
    expect(v.source).toBeUndefined();
    expect(v.status.text).toBe('Sat 12 Dec');
  });

  it('says it is paused, with the date, and shows it is switched off', () => {
    expect(scheduleView(schedule({ pausedUntil: '2027-01-05' }), ctx()).status).toEqual({
      kind: StatusKind.Paused,
      text: 'Paused until 5 Jan',
    });
    const off = scheduleView(schedule({ enabled: false }), ctx());
    expect(off.on).toBe(false);
    expect(off.status).toEqual({ kind: StatusKind.Off, text: 'Switched off' });
  });

  it('says it is running, and which of its zones, in the order of its list', () => {
    const running: RunningItem[] = [
      { zoneId: 11, sourceId: 2, startedAt: NOW, plannedSec: 1200, scheduleId: 1 },
    ];
    expect(scheduleView(schedule(), ctx({ running })).status).toEqual({
      kind: StatusKind.Running,
      text: 'Running now, zone 2 of 3',
    });
    // Running a different schedule's zone, or a manual one, is not this schedule.
    const other: RunningItem[] = [
      { zoneId: 11, sourceId: 2, startedAt: NOW, plannedSec: 60, scheduleId: 9 },
    ];
    expect(scheduleView(schedule(), ctx({ running: other })).status.kind).toBe(StatusKind.Next);
  });

  it('says the first zone when several run at once', () => {
    const running: RunningItem[] = [
      { zoneId: 12, sourceId: 2, startedAt: NOW, plannedSec: 600, scheduleId: 1 },
      { zoneId: 10, sourceId: 2, startedAt: NOW, plannedSec: 600, scheduleId: 1 },
    ];
    expect(scheduleView(schedule(), ctx({ running })).status.text).toBe('Running now, zone 1 of 3');
  });

  it('says there is no run coming when there is none', () => {
    const v = scheduleView(schedule({ nextRunAt: undefined, zones: [] }), ctx());
    expect(v.status).toEqual({ kind: StatusKind.None, text: 'No run coming' });
    expect(v.summary).toBe('No zones');
  });
});

describe('the days, spoken', () => {
  it('names them for a screen reader', () => {
    expect(daysSpoken([true, true, true, true, true, true, true])).toBe('Every day');
    expect(daysSpoken([false, false, false, false, false, false, false])).toBe('No days');
    expect(daysSpoken([false, true, false, false, false, false, false])).toBe('Tuesday');
    expect(daysSpoken([true, false, true, false, true, false, false])).toBe(
      'Monday, Wednesday and Friday',
    );
  });
});
