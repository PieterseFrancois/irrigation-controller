// SPDX-License-Identifier: MIT
import {
  QueueOrigin,
  RunResult,
  type PeriodTotals,
  type Run,
  type Source,
  type SourceId,
  type ZoneTotal,
} from '@irrigation/api';
import { monthShortName, resultLabel } from '@irrigation/components';
import { formatDuration } from '../dashboard/model';
import { features } from '../lib/features';
import { clockTime } from '../dashboard/startModel';
import { dayMonth, localDay, shortDate } from '../schedules/scheduleModel';

/** What the water chart measures. */
export enum Measure {
  Litres = 'Litres',
  Minutes = 'Minutes',
}

/** How far back the chart looks. The first two are days from the run log, the others are kept totals. */
export enum HistoryRange {
  Last7 = 'Last7',
  Last30 = 'Last30',
  Months = 'Months',
  Years = 'Years',
}

export const RANGE_GROUPS = [
  {
    title: 'Recent days',
    hint: 'Runs are kept for 30 days',
    options: [
      { value: HistoryRange.Last7, label: 'Last 7 days', description: 'Each day, with every run' },
      {
        value: HistoryRange.Last30,
        label: 'Last 30 days',
        description: 'Each day, with every run',
      },
    ],
  },
  {
    title: 'Totals',
    hint: 'Kept for good',
    options: [
      {
        value: HistoryRange.Months,
        label: 'Month on month',
        description: 'A column per month, totals only',
      },
      {
        value: HistoryRange.Years,
        label: 'Year on year',
        description: 'A column per year, totals only',
      },
    ],
  },
];

const SECONDS_IN_DAY = 86_400;

/** "2,100 L". A comma between thousands, as the design writes it. */
export function formatLitres(litres: number): string {
  return `${Math.round(litres)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')} L`;
}

/** "2 h 20 min", "45 min", "0 min". For totals, so seconds are left out. */
export function formatTotalTime(sec: number): string {
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rest = min % 60;
  return rest === 0 ? `${h} h` : `${h} h ${String(rest).padStart(2, '0')} min`;
}

/** "10 of 10 min", "6:40 of 15 min", or "Not run" for a run that never started. */
export function runFigure(run: Pick<Run, 'actualSec' | 'plannedSec' | 'result'>): string {
  if (run.result === RunResult.Rejected || run.result === RunResult.Skipped) return 'Not run';
  const ran =
    run.actualSec % 60 === 0
      ? String(run.actualSec / 60)
      : `${Math.floor(run.actualSec / 60)}:${String(run.actualSec % 60).padStart(2, '0')}`;
  const planned =
    run.plannedSec % 60 === 0 ? `${run.plannedSec / 60} min` : formatDuration(run.plannedSec);
  return `${ran} of ${planned}`;
}

/** "06:00, Morning beds" or "18:40, Manual". */
export function runCaption(run: Run, posix: string): string {
  const by =
    run.origin.type === QueueOrigin.Manual ? 'Manual' : (run.origin.scheduleName ?? 'Schedule');
  return `${clockTime(run.startedAt, posix)}, ${by}`;
}

/** "Started by" for the details: Manual, or the schedule's name. */
export function startedBy(run: Run): string {
  return run.origin.type === QueueOrigin.Manual
    ? 'Manual'
    : (run.origin.scheduleName ?? 'A schedule');
}

/**
 * The line under a run when something went wrong, in words made from the run and the user's own
 * source names (never fixed words). Nothing for a run that went to plan.
 */
export function runNote(run: Run, sources: Map<number, Source>): string | undefined {
  const source = sources.get(run.sourceId)?.name ?? 'That water';
  switch (run.result) {
    case RunResult.Rejected:
      return run.note ?? `${source} is not allowed on this zone.`;
    case RunResult.Interrupted:
      return run.note ?? 'Power was lost during the run.';
    case RunResult.Skipped:
      return run.note ?? 'The controller was off at the start time.';
    case RunResult.NoFlow:
      return `The ${source} meter measured no flow for the whole run. Check the water supply or the valve.`;
    case RunResult.HighFlow:
      return `The ${source} meter measured far more water than this zone usually uses. The zone was stopped.`;
    case RunResult.NoPressure:
      return `There was no water pressure on ${source} during the run.`;
    default:
      return run.note;
  }
}

export type DayGroup = {
  /** "YYYY-MM-DD" in the controller's time zone. */
  date: string;
  label: string;
  /** Time the zones ran that day, added up. */
  totalSec: number;
  runs: Run[];
};

/** "Today", "Yesterday" or "Sat 5 Dec". The design sets it in capitals. */
export function dayLabel(date: string, todayIso: string, yesterdayIso: string): string {
  if (date === todayIso) return 'Today';
  if (date === yesterdayIso) return 'Yesterday';
  return shortDate(date);
}

/** Runs (newest first) in a group for each day, newest day first, with the time each day ran. */
export function groupRunsByDay(runs: Run[], nowSec: number, posix: string): DayGroup[] {
  const today = localDay(nowSec, posix);
  const yesterday = localDay(today.midnight - 3600, posix);
  const groups: DayGroup[] = [];
  for (const run of runs) {
    const date = localDay(run.startedAt, posix).iso;
    let group = groups[groups.length - 1];
    if (!group || group.date !== date) {
      group = { date, label: dayLabel(date, today.iso, yesterday.iso), totalSec: 0, runs: [] };
      groups.push(group);
    }
    group.runs.push(run);
    group.totalSec += run.actualSec;
  }
  return groups;
}

/** "Today 05:30, completed" for a zone's last run, as the zone list captions it. */
export function lastRunCaption(run: Run, nowSec: number, posix: string): string {
  const today = localDay(nowSec, posix);
  const day = localDay(run.startedAt, posix);
  const ago = Math.round((today.midnight - day.midnight) / SECONDS_IN_DAY);
  const when =
    ago <= 0
      ? 'Today'
      : ago === 1
        ? 'Yesterday'
        : ago < 7
          ? shortDate(day.iso).slice(0, 3)
          : dayMonth(day.iso);
  const time = ago === 1 ? '' : ` ${clockTime(run.startedAt, posix)}`;
  return `${when}${time}, ${resultLabel(run.result).toLowerCase()}`;
}

/** One column of the water chart. */
export type Column = {
  key: string;
  /** What is written under it: "Wed", "7", "Jan", "2026". */
  label: string;
  /** A full name for the details and for screen readers: "Tue 8 Dec", "Aug 2026". */
  name: string;
  /** From the bottom up, one part per source that is measured. */
  parts: { sourceId: SourceId; value: number }[];
  total: number;
  problems: number;
};

/** A source has a meter, so it has litres. Without one, only minutes. */
export const isMetered = (s: Source | undefined): boolean =>
  features.flowMeter && s?.flowMeter === true;

/** The sources that take part in a chart: those that are measured in the chosen unit. */
export function chartSources(sources: Source[], measure: Measure): Source[] {
  return measure === Measure.Litres ? sources.filter(isMetered) : sources;
}

/** The value of one source in one period, in the chosen unit. */
function valueOf(totals: PeriodTotals, sourceId: SourceId, measure: Measure): number {
  const t = totals.sources.find((s) => s.sourceId === sourceId);
  if (!t) return 0;
  return measure === Measure.Litres ? (t.litres ?? 0) : t.sec / 60;
}

export function columnsFrom(
  periods: PeriodTotals[],
  range: HistoryRange,
  measure: Measure,
  sources: Source[],
): Column[] {
  const used = chartSources(sources, measure);
  return periods.map((p) => {
    const parts = used.map((s) => ({ sourceId: s.id, value: valueOf(p, s.id, measure) }));
    const y = Number(p.key.slice(0, 4));
    const m = Number(p.key.slice(5, 7));
    const label =
      range === HistoryRange.Last7
        ? shortDate(p.key).slice(0, 3)
        : range === HistoryRange.Last30
          ? String(Number(p.key.slice(8, 10)))
          : range === HistoryRange.Months
            ? monthShortName(m)
            : String(y);
    const name =
      range === HistoryRange.Last7 || range === HistoryRange.Last30
        ? shortDate(p.key)
        : range === HistoryRange.Months
          ? `${monthShortName(m)} ${y}`
          : String(y);
    return {
      key: p.key,
      label,
      name,
      parts,
      total: parts.reduce((t, x) => t + x.value, 0),
      problems: p.problems,
    };
  });
}

/** The tallest column, which the dashed line and the bar heights are measured against. */
export const tallest = (columns: Column[]): number => Math.max(0, ...columns.map((c) => c.total));

/**
 * A round number at or above a value, for the top of a chart: 1,198 is 1,200 and 145 is 150.
 * It steps through 1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8 and 10 of each power of ten.
 */
export function niceMax(value: number): number {
  if (value <= 0) return 0;
  const power = 10 ** Math.floor(Math.log10(value));
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const step = steps.find((s) => s * power >= value - 1e-9) ?? 10;
  return Math.round(step * power * 1e6) / 1e6;
}

/** "550 L" or "55 min" for a value in the chosen unit. */
export function formatMeasure(value: number, measure: Measure): string {
  return measure === Measure.Litres ? formatLitres(value) : formatTotalTime(value * 60);
}

/** Adds the zones of several periods together, keeping each zone's last name. */
export function sumZones(periods: PeriodTotals[]): ZoneTotal[] {
  const byZone = new Map<number, ZoneTotal>();
  for (const p of periods) {
    for (const z of p.zones) {
      const t = byZone.get(z.zoneId) ?? {
        zoneId: z.zoneId,
        zoneOutput: z.zoneOutput,
        zoneName: z.zoneName,
        sec: 0,
        runs: 0,
        problems: 0,
      };
      t.zoneName = z.zoneName;
      t.sec += z.sec;
      t.runs += z.runs;
      t.problems += z.problems;
      if (z.litres !== undefined) t.litres = (t.litres ?? 0) + z.litres;
      if (z.litresEstimated) t.litresEstimated = true;
      byZone.set(z.zoneId, t);
    }
  }
  return [...byZone.values()];
}

/** The total over several periods, in the chosen unit, for the card's "2,600 L total". */
export function grandTotal(columns: Column[]): number {
  return columns.reduce((t, c) => t + c.total, 0);
}

/** The first and last day of the range, "YYYY-MM-DD", in the controller's time zone. */
export function dayRange(range: HistoryRange, nowSec: number, posix: string): [string, string] {
  const today = localDay(nowSec, posix);
  const days = range === HistoryRange.Last7 ? 7 : 30;
  const first = localDay(today.midnight - (days - 1) * SECONDS_IN_DAY + 12 * 3600, posix);
  return [first.iso, today.iso];
}

export enum ZoneSort {
  Number = 'Number',
  MostWater = 'MostWater',
  Name = 'Name',
}

export type ZoneHistoryRow = {
  zoneId: number;
  output: number;
  name: string;
  /** The zone no longer exists. Its history stays. */
  removed: boolean;
  totals: ZoneTotal;
};

/** Zones in the order chosen. Most water puts the zones that used the most first. */
export function sortRows(
  rows: ZoneHistoryRow[],
  sort: ZoneSort,
  measure: Measure,
): ZoneHistoryRow[] {
  const used = (r: ZoneHistoryRow): number =>
    measure === Measure.Litres && r.totals.litres !== undefined ? r.totals.litres : r.totals.sec;
  return [...rows].sort((a, b) =>
    sort === ZoneSort.MostWater
      ? used(b) - used(a) || a.output - b.output
      : sort === ZoneSort.Name
        ? a.name.localeCompare(b.name)
        : a.output - b.output,
  );
}

/** All twelve months of a year, an empty one where there is no data, so the chart always shows Jan to Dec. */
export function fillMonths(year: number, months: PeriodTotals[]): PeriodTotals[] {
  return Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    return months.find((m) => m.key === key) ?? { key, sources: [], zones: [], problems: 0 };
  });
}
