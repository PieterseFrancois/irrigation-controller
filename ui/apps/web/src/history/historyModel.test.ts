// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  QueueOrigin,
  RunResult,
  SourceSwitching,
  type PeriodTotals,
  type Run,
  type Source,
} from '@irrigation/api';
import { beforeAll, afterAll } from 'vitest';
import { features } from '../lib/features';
import {
  HistoryRange,
  Measure,
  ZoneSort,
  columnsFrom,
  dayRange,
  formatLitres,
  formatMeasure,
  formatTotalTime,
  groupRunsByDay,
  lastRunCaption,
  niceMax,
  runCaption,
  runFigure,
  runNote,
  sortRows,
  sumZones,
  tallest,
} from './historyModel';

// The litres code is kept for when flow meters are switched on, so it is tested with them on.
beforeAll(() => {
  features.flowMeter = true;
});
afterAll(() => {
  features.flowMeter = false;
});

const NOW = Date.UTC(2026, 11, 8, 12, 0) / 1000; // Tuesday 8 December, 12:00
const at = (d: number, h: number, m = 0) => Date.UTC(2026, 11, d, h, m) / 1000;
const source = (id: 1 | 2, name: string, flowMeter: boolean): Source => ({
  id,
  name,
  icon: 'Droplet',
  colour: '#fff',
  switching: SourceSwitching.Automatic,
  flowMeter,
  rev: 1,
});
const mains = source(1, 'Mains', true);
const recycled = source(2, 'Recycled', false);
const run = (over: Partial<Run> = {}): Run => ({
  id: 1,
  zoneId: 3,
  zoneOutput: 3,
  zoneName: 'Vegetable beds',
  sourceId: 1,
  origin: { type: QueueOrigin.Schedule, scheduleName: 'Morning beds' },
  startedAt: at(8, 6, 0),
  startTimeReliable: true,
  plannedSec: 600,
  actualSec: 600,
  result: RunResult.Completed,
  ...over,
});

describe('the figures', () => {
  it('writes litres with a comma, and totals as hours and minutes', () => {
    expect(formatLitres(2600)).toBe('2,600 L');
    expect(formatLitres(214)).toBe('214 L');
    expect(formatTotalTime(8400)).toBe('2 h 20 min');
    expect(formatTotalTime(2700)).toBe('45 min');
    expect(formatTotalTime(7200)).toBe('2 h');
    expect(formatTotalTime(0)).toBe('0 min');
  });

  it('says how long a run ran against how long it should', () => {
    expect(runFigure(run())).toBe('10 of 10 min');
    expect(runFigure(run({ actualSec: 400, plannedSec: 900 }))).toBe('6:40 of 15 min');
    expect(runFigure(run({ actualSec: 195, plannedSec: 1200 }))).toBe('3:15 of 20 min');
    expect(runFigure(run({ actualSec: 0, result: RunResult.Rejected }))).toBe('Not run');
  });

  it('captions a run with its time and who started it', () => {
    expect(runCaption(run(), 'UTC0')).toBe('06:00, Morning beds');
    expect(runCaption(run({ origin: { type: QueueOrigin.Manual } }), 'UTC0')).toBe('06:00, Manual');
  });
});

describe('the note under a run', () => {
  const sources = new Map([
    [1, mains],
    [2, recycled],
  ]);
  it('uses the names the user gave their sources', () => {
    expect(runNote(run({ sourceId: 2, result: RunResult.Rejected }), sources)).toBe(
      'Recycled is not allowed on this zone.',
    );
    expect(runNote(run({ result: RunResult.NoFlow }), sources)).toBe(
      'The Mains meter measured no flow for the whole run. Check the water supply or the valve.',
    );
  });
  it('has nothing to say about a run that went to plan', () => {
    expect(runNote(run(), sources)).toBeUndefined();
  });
});

describe('runs by day', () => {
  it('groups them under Today and Yesterday and adds up the day', () => {
    const groups = groupRunsByDay(
      [
        run({ id: 4, startedAt: at(8, 6, 0) }),
        run({ id: 3, startedAt: at(8, 5, 30), actualSec: 1200 }),
        run({ id: 2, startedAt: at(7, 19, 12), actualSec: 400 }),
        run({ id: 1, startedAt: at(5, 18, 0) }),
      ],
      NOW,
      'UTC0',
    );
    expect(groups.map((g) => g.label)).toEqual(['Today', 'Yesterday', 'Sat 5 Dec']);
    expect(groups[0]?.totalSec).toBe(1800);
    expect(groups[0]?.runs).toHaveLength(2);
  });

  it('captions a last run by how long ago it was', () => {
    expect(lastRunCaption(run({ startedAt: at(8, 5, 30) }), NOW, 'UTC0')).toBe(
      'Today 05:30, completed',
    );
    expect(
      lastRunCaption(run({ startedAt: at(7, 18, 40), result: RunResult.Rejected }), NOW, 'UTC0'),
    ).toBe('Yesterday, rejected');
    expect(
      lastRunCaption(run({ startedAt: at(4, 20, 10), result: RunResult.StopAll }), NOW, 'UTC0'),
    ).toBe('Fri 20:10, stop all');
  });
});

describe('the chart', () => {
  const day = (key: string, mainsL: number, recycledSec: number, problems = 0): PeriodTotals => ({
    key,
    sources: [
      { sourceId: 1, sec: 600, litres: mainsL },
      { sourceId: 2, sec: recycledSec },
    ],
    zones: [],
    problems,
  });
  const periods = [day('2026-12-07', 340, 1200), day('2026-12-08', 120, 600, 1)];

  it('measures litres for the metered source only, and minutes for both', () => {
    const litres = columnsFrom(periods, HistoryRange.Last7, Measure.Litres, [mains, recycled]);
    expect(litres[0]?.parts).toEqual([{ sourceId: 1, value: 340 }]);
    expect(litres[0]?.label).toBe('Mon');
    expect(litres[0]?.name).toBe('Mon 7 Dec');
    const minutes = columnsFrom(periods, HistoryRange.Last7, Measure.Minutes, [mains, recycled]);
    expect(minutes[0]?.parts).toEqual([
      { sourceId: 1, value: 10 },
      { sourceId: 2, value: 20 },
    ]);
    expect(minutes[1]?.problems).toBe(1);
    expect(tallest(minutes)).toBe(30);
  });

  it('labels days of the month, months and years', () => {
    expect(columnsFrom(periods, HistoryRange.Last30, Measure.Litres, [mains])[0]?.label).toBe('7');
    expect(
      columnsFrom([day('2026-08', 1, 1)], HistoryRange.Months, Measure.Litres, [mains])[0]?.name,
    ).toBe('Aug 2026');
    expect(
      columnsFrom([day('2025', 1, 1)], HistoryRange.Years, Measure.Litres, [mains])[0]?.label,
    ).toBe('2025');
  });

  it('rounds the top of the chart up to a round number', () => {
    expect(niceMax(1198)).toBe(1200);
    expect(niceMax(145)).toBe(150);
    expect(niceMax(550)).toBe(600);
    expect(niceMax(1200)).toBe(1200);
    expect(niceMax(6933)).toBe(8000);
    expect(niceMax(7)).toBe(8);
    expect(niceMax(0)).toBe(0);
  });

  it('writes a value in the chosen unit', () => {
    expect(formatMeasure(550, Measure.Litres)).toBe('550 L');
    expect(formatMeasure(70, Measure.Minutes)).toBe('1 h 10 min');
  });

  it('finds the days a range covers', () => {
    expect(dayRange(HistoryRange.Last7, NOW, 'UTC0')).toEqual(['2026-12-02', '2026-12-08']);
    expect(dayRange(HistoryRange.Last30, NOW, 'UTC0')).toEqual(['2026-11-09', '2026-12-08']);
  });
});

describe('the zone list', () => {
  const total = (zoneId: number, sec: number, litres?: number) => ({
    zoneId,
    zoneOutput: zoneId,
    zoneName: `Zone ${zoneId}`,
    sec,
    runs: 1,
    problems: 0,
    ...(litres !== undefined ? { litres } : {}),
  });
  const periods: PeriodTotals[] = [
    { key: '2026-12-07', sources: [], zones: [total(1, 600, 100), total(2, 300)], problems: 0 },
    { key: '2026-12-08', sources: [], zones: [total(1, 600, 120)], problems: 0 },
  ];

  it('adds each zone up over the range', () => {
    const sums = sumZones(periods);
    expect(sums.find((z) => z.zoneId === 1)).toMatchObject({ sec: 1200, runs: 2, litres: 220 });
    expect(sums.find((z) => z.zoneId === 2)?.litres).toBeUndefined();
  });

  it('sorts by number, by name or by most water', () => {
    const rows = sumZones(periods).map((t) => ({
      zoneId: t.zoneId,
      output: t.zoneOutput,
      name: t.zoneName,
      removed: false,
      totals: t,
    }));
    expect(sortRows(rows, ZoneSort.MostWater, Measure.Minutes)[0]?.zoneId).toBe(1);
    expect(sortRows(rows, ZoneSort.Number, Measure.Litres).map((r) => r.zoneId)).toEqual([1, 2]);
    expect(sortRows(rows, ZoneSort.Name, Measure.Litres).map((r) => r.name)).toEqual([
      'Zone 1',
      'Zone 2',
    ]);
  });
});
