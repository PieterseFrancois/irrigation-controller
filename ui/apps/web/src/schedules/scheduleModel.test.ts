// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { RepeatType, ScheduleWarning, type Schedule, type ScheduleDraft } from '@irrigation/api';
import {
  addDays,
  overlappingSchedule,
  changedSections,
  changedSentence,
  dayMonth,
  doneAbout,
  draftProblems,
  elapsedSec,
  fixNote,
  groupUpcoming,
  inSeason,
  isOn,
  localDay,
  nextRunLabel,
  notListedNote,
  onceLabel,
  pausedUntilLabel,
  seasonLabel,
  shortDate,
  upcomingRuns,
  warningNote,
  waterSec,
  zonesHeading,
  zonesSummary,
} from './scheduleModel';

const ALL = [true, true, true, true, true, true, true];
const zones = (...mins: number[]) => mins.map((m, i) => ({ zoneId: i + 1, durationSec: m * 60 }));

// Tue 8 Dec 2026, 12:00 UTC. In UTC all the clocks below read the same as the sums.
const NOW = Date.UTC(2026, 11, 8, 12, 0) / 1000;
const at = (y: number, mo: number, d: number, h: number, mi = 0) =>
  Date.UTC(y, mo - 1, d, h, mi) / 1000;

function schedule(over: Partial<Schedule> = {}): Schedule {
  return {
    id: 1,
    name: 'Front lawns',
    startTime: '18:30',
    repeat: { type: RepeatType.Weekly, days: ALL },
    sourceId: 1,
    zones: zones(20, 20),
    zonesAtOnce: 2,
    rev: 1,
    ...over,
  };
}

describe('how long a schedule takes', () => {
  it('adds the zones for the water, and works out the time for the run', () => {
    expect(waterSec(zones(20, 20))).toBe(2400);
    // Two at once: both run together, so the run takes 20 minutes.
    expect(elapsedSec(zones(20, 20), 2)).toBe(1200);
    // One at a time: 40 minutes.
    expect(elapsedSec(zones(20, 20), 1)).toBe(2400);
    // Three zones, two at once: the first two together, then the third.
    expect(elapsedSec(zones(10, 20, 5), 2)).toBe(1500);
  });

  it('says it as zones and minutes, and where it ends', () => {
    expect(zonesSummary(zones(20, 20))).toBe('2 zones, 40 min');
    expect(zonesSummary(zones(15))).toBe('1 zone, 15 min');
    expect(zonesSummary([])).toBe('No zones');
    expect(zonesHeading({ startTime: '18:30', zones: zones(20, 20), zonesAtOnce: 2 })).toBe(
      '2 zones, 40 min, done about 18:50',
    );
    expect(zonesHeading({ startTime: '18:30', zones: [], zonesAtOnce: 1 })).toBe('');
  });

  it('knows when a run ends after midnight', () => {
    expect(doneAbout('23:30', zones(20, 20), 1)).toEqual({ time: '00:10', afterMidnight: true });
    expect(doneAbout('06:00', zones(15, 20), 1)).toEqual({ time: '06:35', afterMidnight: false });
  });
});

describe('the words for a schedule', () => {
  it('names a date, a one-time schedule and a pause', () => {
    expect(shortDate('2026-12-12')).toBe('Sat 12 Dec');
    expect(dayMonth('2027-01-05')).toBe('5 Jan');
    expect(onceLabel('2026-12-12')).toBe('Once, Sat 12 Dec');
    expect(pausedUntilLabel('2027-01-05', '2026-12-08')).toBe('Paused until 5 Jan');
    expect(pausedUntilLabel('2026-12-01', '2026-12-08')).toBeUndefined();
    expect(pausedUntilLabel(undefined, '2026-12-08')).toBeUndefined();
  });

  it('says a season, and knows when a date is in it, over the new year too', () => {
    expect(seasonLabel(undefined)).toBe('Always');
    const winter = { start: { month: 10, day: 1 }, end: { month: 3, day: 31 } };
    expect(seasonLabel(winter)).toBe('1 Oct to 31 Mar');
    expect(inSeason(winter, 12, 25)).toBe(true);
    expect(inSeason(winter, 2, 1)).toBe(true);
    expect(inSeason(winter, 7, 1)).toBe(false);
    const summer = { start: { month: 4, day: 1 }, end: { month: 9, day: 30 } };
    expect(inSeason(summer, 12, 25)).toBe(false);
    expect(inSeason(summer, 4, 1)).toBe(true);
  });

  it('treats a schedule as on unless it was switched off', () => {
    expect(isOn({})).toBe(true);
    expect(isOn({ enabled: true })).toBe(true);
    expect(isOn({ enabled: false })).toBe(false);
  });
});

describe('when it runs next', () => {
  const next = (
    nextRunAt: number,
    repeat: Schedule['repeat'] = { type: RepeatType.Weekly, days: ALL },
  ) => nextRunLabel({ nextRunAt, repeat }, NOW, 'UTC0');

  it('says Today, the weekday within the week, or the date', () => {
    expect(next(at(2026, 12, 8, 18, 30))).toBe('Today 18:30');
    expect(next(at(2026, 12, 9, 6, 30))).toBe('Wednesday 06:30');
    expect(next(at(2026, 12, 10, 5, 0))).toBe('Thursday 05:00');
    expect(next(at(2026, 12, 20, 5, 0))).toBe('Sun 20 Dec 05:00');
  });

  it('says only the date for a one-time schedule, unless it is today', () => {
    const once = { type: RepeatType.Once, date: '2026-12-12', bypass: false } as const;
    expect(next(at(2026, 12, 12, 7, 0), once)).toBe('Sat 12 Dec');
    expect(next(at(2026, 12, 8, 18, 0), once)).toBe('Today 18:00');
  });

  it('says nothing when there is no next run', () => {
    expect(
      nextRunLabel({ repeat: { type: RepeatType.Weekly, days: ALL } }, NOW, 'UTC0'),
    ).toBeUndefined();
  });

  it('reads the day in the controller time zone, not UTC', () => {
    // 23:30 UTC on the 8th is 01:30 on the 9th two hours ahead.
    const sast = 'SAST-2';
    expect(localDay(at(2026, 12, 8, 23, 30), sast).iso).toBe('2026-12-09');
    expect(
      nextRunLabel(
        { nextRunAt: at(2026, 12, 8, 23, 30), repeat: { type: RepeatType.Weekly, days: ALL } },
        NOW,
        sast,
      ),
    ).toBe('Wednesday 01:30');
  });
});

describe('the upcoming runs', () => {
  it('lists each day a schedule runs, in time order, and marks the ones that have happened today', () => {
    const early = schedule({ id: 2, name: 'Beds', startTime: '06:30' });
    const late = schedule({
      id: 3,
      name: 'Front',
      startTime: '18:30',
      nextRunAt: at(2026, 12, 8, 18, 30),
    });
    const runs = upcomingRuns([late, early], NOW, 2, 'UTC0');
    expect(runs.map((r) => `${r.date} ${r.time} ${r.scheduleId} ${r.done}`)).toEqual([
      '2026-12-08 06:30 2 true',
      '2026-12-08 18:30 3 false',
      '2026-12-09 06:30 2 true'.replace('true', 'false'),
      '2026-12-09 18:30 3 false',
    ]);
  });

  it('follows the days of the week, a one-time date, a pause, a season and a switch', () => {
    const weekdays = schedule({
      repeat: { type: RepeatType.Weekly, days: [true, true, true, true, true, false, false] },
    });
    expect(upcomingRuns([weekdays], NOW, 7, 'UTC0').map((r) => r.date)).toEqual(
      ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14'].filter(
        (d) => d <= '2026-12-14',
      ),
    );
    const once = schedule({ repeat: { type: RepeatType.Once, date: '2026-12-12', bypass: false } });
    expect(upcomingRuns([once], NOW, 7, 'UTC0').map((r) => r.date)).toEqual(['2026-12-12']);
    const paused = schedule({ pausedUntil: '2026-12-10' });
    expect(upcomingRuns([paused], NOW, 4, 'UTC0').map((r) => r.date)).toEqual([
      '2026-12-10',
      '2026-12-11',
    ]);
    const summer = schedule({
      season: { start: { month: 4, day: 1 }, end: { month: 9, day: 30 } },
    });
    expect(upcomingRuns([summer], NOW, 7, 'UTC0')).toEqual([]);
    expect(upcomingRuns([schedule({ enabled: false })], NOW, 7, 'UTC0')).toEqual([]);
    expect(upcomingRuns([schedule({ zones: [] })], NOW, 7, 'UTC0')).toEqual([]);
  });

  it('leaves out a run the controller has skipped', () => {
    // The controller says its next run is tomorrow, so today's coming run was skipped.
    const skipped = schedule({ startTime: '18:30', nextRunAt: at(2026, 12, 9, 18, 30) });
    expect(upcomingRuns([skipped], NOW, 2, 'UTC0').map((r) => r.date)).toEqual(['2026-12-09']);
  });

  it('groups by day, headed Today, Tomorrow with its weekday, then the weekday', () => {
    const s = schedule({ startTime: '18:30', nextRunAt: at(2026, 12, 8, 18, 30) });
    const groups = groupUpcoming(upcomingRuns([s], NOW, 4, 'UTC0'), NOW, 'UTC0');
    expect(groups.map((g) => g.label)).toEqual([
      'Today',
      'Tomorrow, Wednesday',
      'Thursday',
      'Friday',
    ]);
    expect(groups.every((g) => g.runs.length === 1)).toBe(true);
  });

  it('uses the date for a day a week or more away', () => {
    const s = schedule({ repeat: { type: RepeatType.Once, date: '2026-12-20', bypass: false } });
    const groups = groupUpcoming(upcomingRuns([s], NOW, 14, 'UTC0'), NOW, 'UTC0');
    expect(groups.map((g) => g.label)).toEqual(['Sun 20 Dec']);
  });

  it('names what is not listed', () => {
    const off = schedule({ id: 4, name: 'Greenhouse mist', enabled: false });
    const paused = schedule({ id: 5, name: 'Pond', pausedUntil: '2027-01-05' });
    const fine = schedule({ id: 6, name: 'Lawns' });
    expect(notListedNote([fine], '2026-12-08')).toBeUndefined();
    expect(notListedNote([off, fine], '2026-12-08')).toBe(
      'Greenhouse mist is paused, so it is not listed.',
    );
    expect(notListedNote([off, paused, fine], '2026-12-08')).toBe(
      'Greenhouse mist and Pond are paused, so they are not listed.',
    );
  });
});

describe('what stops a schedule being saved', () => {
  it('needs a day for a repeating schedule, a date for a one-time one, and a zone', () => {
    expect(
      draftProblems({ repeat: { type: RepeatType.Weekly, days: ALL }, zones: zones(10) }),
    ).toEqual({});
    expect(
      draftProblems({
        repeat: { type: RepeatType.Weekly, days: new Array(7).fill(false) },
        zones: [],
      }),
    ).toEqual({ days: 'Choose at least one day', zones: 'Add at least one zone' });
    expect(
      draftProblems({
        repeat: { type: RepeatType.Once, date: '', bypass: false },
        zones: zones(10),
      }),
    ).toEqual({ date: 'Choose a date' });
  });

  it('says how many things to fix', () => {
    expect(fixNote(0)).toBe('');
    expect(fixNote(1)).toBe('Fix the item above to save.');
    expect(fixNote(2)).toBe('Fix the two items above to save.');
    expect(fixNote(3)).toBe('Fix the 3 items above to save.');
  });

  it('warns without blocking', () => {
    expect(warningNote(ScheduleWarning.EndsAfterMidnight)).toBe('This run ends after midnight.');
    expect(
      warningNote(ScheduleWarning.OverlapsOtherSchedule, [{ name: 'Beds', time: '06:30' }]),
    ).toBe('This overlaps Beds at 06:30. Extra zones wait in the queue.');
    expect(warningNote(ScheduleWarning.OverlapsOtherSchedule)).toBe(
      'This overlaps another schedule. Extra zones wait in the queue.',
    );
    expect(warningNote(ScheduleWarning.NoZones)).toBeUndefined();
  });
});

describe('what was changed', () => {
  const before: ScheduleDraft = {
    name: 'Front lawns',
    startTime: '18:30',
    repeat: { type: RepeatType.Weekly, days: ALL },
    sourceId: 1,
    zones: zones(20, 20),
    zonesAtOnce: 2,
  };

  it('is nothing for the same draft', () => {
    expect(changedSections(before, structuredClone(before))).toEqual([]);
  });

  it('lists each part that differs, in the order of the page', () => {
    const after: ScheduleDraft = {
      ...before,
      zones: zones(20),
      startTime: '19:00',
      pausedUntil: '2027-01-05',
    };
    expect(changedSections(before, after)).toEqual(['the start time', 'the zones', 'the pause']);
  });

  it('writes it as a sentence', () => {
    expect(changedSentence(['the start time'])).toBe(
      'You changed the start time. Leaving now would lose it.',
    );
    expect(changedSentence(['the start time', 'the zones'])).toBe(
      'You changed the start time and the zones. Leaving now would lose them.',
    );
    expect(changedSentence(['the name', 'the days', 'the season'])).toBe(
      'You changed the name, the days and the season. Leaving now would lose them.',
    );
  });
});

describe('dates and overlaps', () => {
  it('adds days to a date, over the end of a month and a year', () => {
    expect(addDays('2026-12-08', 7)).toBe('2026-12-15');
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(addDays('2027-01-04', -7)).toBe('2026-12-28');
    expect(addDays('nonsense', 1)).toBe('nonsense');
  });

  it('finds another schedule at the same time on a shared day', () => {
    const beds = schedule({ id: 2, name: 'Beds', startTime: '18:40', zones: zones(20) });
    const draft = {
      startTime: '18:30',
      repeat: { type: RepeatType.Weekly, days: ALL } as Schedule['repeat'],
      zones: zones(20, 20),
      zonesAtOnce: 1,
    };
    expect(overlappingSchedule(draft, [beds], undefined)?.name).toBe('Beds');
    // Not itself, and not when it ends before the other starts.
    expect(overlappingSchedule(draft, [beds], 2)).toBeUndefined();
    expect(
      overlappingSchedule({ ...draft, startTime: '06:00' }, [beds], undefined),
    ).toBeUndefined();
  });

  it('needs a day in common, a date in common for two one-time runs, and ignores one that is off', () => {
    const weekend = schedule({
      id: 3,
      startTime: '18:30',
      repeat: { type: RepeatType.Weekly, days: [false, false, false, false, false, true, true] },
    });
    const weekdays = {
      startTime: '18:30',
      repeat: {
        type: RepeatType.Weekly,
        days: [true, true, true, true, true, false, false],
      } as Schedule['repeat'],
      zones: zones(20),
      zonesAtOnce: 1,
    };
    expect(overlappingSchedule(weekdays, [weekend], undefined)).toBeUndefined();
    const onceA = schedule({
      id: 4,
      repeat: { type: RepeatType.Once, date: '2026-12-12', bypass: false },
    });
    const onceB = {
      ...weekdays,
      repeat: { type: RepeatType.Once, date: '2026-12-13', bypass: false } as Schedule['repeat'],
    };
    expect(overlappingSchedule(onceB, [onceA], undefined)).toBeUndefined();
    expect(
      overlappingSchedule(weekdays, [schedule({ id: 5, enabled: false })], undefined),
    ).toBeUndefined();
  });
});
