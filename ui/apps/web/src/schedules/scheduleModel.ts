// SPDX-License-Identifier: MIT
import {
  RepeatType,
  ScheduleWarning,
  posixOffsetMin,
  type MonthDay,
  type Schedule,
  type ScheduleDraft,
  type ScheduleZone,
} from '@irrigation/api';
import { longDateLabel, monthName, monthShortName, parseIso } from '@irrigation/components';
import { clockTime } from '../dashboard/startModel';
import { formatDuration } from '../dashboard/model';

/** The week as the design draws it, Monday first. */
export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const DAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

const SECONDS_IN_DAY = 86_400;
const WEEKDAYS_SUN_FIRST = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n: number): string => String(n).padStart(2, '0');

/** A schedule that is switched off never runs. Left out means on. */
export const isOn = (s: Pick<Schedule, 'enabled'>): boolean => s.enabled !== false;

/** The controller's own date and weekday (0 is Monday) for a moment. */
export function localDay(
  sec: number,
  posix: string,
): { iso: string; weekday: number; midnight: number } {
  const offset = posixOffsetMin(posix, sec) * 60;
  const midnight = Math.floor((sec + offset) / SECONDS_IN_DAY) * SECONDS_IN_DAY;
  const d = new Date(midnight * 1000);
  return {
    iso: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    weekday: (d.getUTCDay() + 6) % 7,
    midnight: midnight - offset,
  };
}

/** "Sat 12 Dec", from a "YYYY-MM-DD" date. */
export function shortDate(iso: string): string {
  const d = parseIso(iso);
  if (!d) return '';
  const weekday = WEEKDAYS_SUN_FIRST[new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay()];
  return `${weekday} ${d.day} ${monthShortName(d.month)}`;
}

/** "5 Jan", from a "YYYY-MM-DD" date. */
export function dayMonth(iso: string): string {
  const d = parseIso(iso);
  return d ? `${d.day} ${monthShortName(d.month)}` : '';
}

/** The time zone seconds add up to for a list: the zones' times added, not how long it takes. */
export const waterSec = (zones: ScheduleZone[]): number =>
  zones.reduce((total, z) => total + z.durationSec, 0);

/**
 * How long a run takes from start to finish. Zones run in list order, up to `zonesAtOnce` at a
 * time, and the next ones start when the group has finished.
 */
export function elapsedSec(zones: ScheduleZone[], zonesAtOnce: number): number {
  const per = Math.max(1, zonesAtOnce);
  let total = 0;
  for (let i = 0; i < zones.length; i += per) {
    total += Math.max(...zones.slice(i, i + per).map((z) => z.durationSec));
  }
  return total;
}

/** "3 zones, 50 min". */
export function zonesSummary(zones: ScheduleZone[]): string {
  const n = zones.length;
  if (n === 0) return 'No zones';
  return `${n} ${n === 1 ? 'zone' : 'zones'}, ${formatDuration(waterSec(zones))}`;
}

/** The time of day a run ends, "18:50", and whether that is after midnight. */
export function doneAbout(
  startTime: string,
  zones: ScheduleZone[],
  zonesAtOnce: number,
): { time: string; afterMidnight: boolean } {
  const [h, m] = startTime.split(':').map(Number);
  const startMin = (h ?? 0) * 60 + (m ?? 0);
  const end = startMin + Math.ceil(elapsedSec(zones, zonesAtOnce) / 60);
  return {
    time: `${pad(Math.floor((end % 1440) / 60))}:${pad(end % 60)}`,
    afterMidnight: end > 1440,
  };
}

/** "2 zones, 40 min, done about 18:50", over the zones heading in the editor. */
export function zonesHeading(
  draft: Pick<ScheduleDraft, 'startTime' | 'zones' | 'zonesAtOnce'>,
): string {
  if (draft.zones.length === 0) return '';
  const done = doneAbout(draft.startTime, draft.zones, draft.zonesAtOnce);
  return `${zonesSummary(draft.zones)}, done about ${done.time}`;
}

/** What a repeat is called when it is one date: "Once, Sat 12 Dec". */
export function onceLabel(date: string): string {
  return `Once, ${shortDate(date)}`;
}

/**
 * When it runs next, for the card: "Today 18:30", "Wednesday 06:30" within the week, or the date
 * ("Sat 12 Dec") for a one-time schedule or a run further off.
 */
export function nextRunLabel(
  schedule: Pick<Schedule, 'nextRunAt' | 'repeat'>,
  nowSec: number,
  posix: string,
): string | undefined {
  if (schedule.nextRunAt === undefined) return undefined;
  const today = localDay(nowSec, posix);
  const run = localDay(schedule.nextRunAt, posix);
  const time = clockTime(schedule.nextRunAt, posix);
  if (run.iso === today.iso) return `Today ${time}`;
  if (schedule.repeat.type === RepeatType.Once) return shortDate(run.iso);
  const days = Math.round((run.midnight - today.midnight) / SECONDS_IN_DAY);
  return days < 7 ? `${DAY_NAMES[run.weekday]} ${time}` : `${shortDate(run.iso)} ${time}`;
}

/** "Paused until 5 Jan", or nothing when it is not paused (a date that has passed is not a pause). */
export function pausedUntilLabel(
  pausedUntil: string | undefined,
  todayIso: string,
): string | undefined {
  if (!pausedUntil || pausedUntil <= todayIso) return undefined;
  return `Paused until ${dayMonth(pausedUntil)}`;
}

/** "1 Oct to 31 Mar", or "Always". */
export function seasonLabel(season: Schedule['season']): string {
  if (!season) return 'Always';
  return `${season.start.day} ${monthShortName(season.start.month)} to ${season.end.day} ${monthShortName(season.end.month)}`;
}

/** "1 October". */
export const monthDayLabel = (md: MonthDay): string => `${md.day} ${monthName(md.month)}`;

/** Whether a date falls in a season, which may run over the new year (1 October to 31 March). */
export function inSeason(
  season: NonNullable<Schedule['season']>,
  month: number,
  day: number,
): boolean {
  const v = month * 100 + day;
  const start = season.start.month * 100 + season.start.day;
  const end = season.end.month * 100 + season.end.day;
  return start <= end ? v >= start && v <= end : v >= start || v <= end;
}

/** One run a schedule will make on a day, for the Upcoming list. */
export type UpcomingRun = {
  scheduleId: number;
  /** The controller's date, "YYYY-MM-DD". */
  date: string;
  startSec: number;
  time: string;
  /** It started earlier today. */
  done: boolean;
};

/**
 * The runs the schedules will make over the next `days` days (today counts), on the controller's
 * clock. A schedule that is off, has no zones, is paused or is out of season makes none on those
 * days. A run before the controller's own "next run" has been skipped, so it is left out.
 */
export function upcomingRuns(
  schedules: Schedule[],
  nowSec: number,
  days: number,
  posix: string,
): UpcomingRun[] {
  const today = localDay(nowSec, posix);
  const runs: UpcomingRun[] = [];
  for (const s of schedules) {
    if (!isOn(s) || s.zones.length === 0) continue;
    const [h, m] = s.startTime.split(':').map(Number);
    for (let d = 0; d < days; d++) {
      const midnight = today.midnight + d * SECONDS_IN_DAY;
      // Noon on that day avoids the hour a clock change moves.
      const day = localDay(midnight + 12 * 3600, posix);
      const occurs =
        s.repeat.type === RepeatType.Once ? s.repeat.date === day.iso : s.repeat.days[day.weekday];
      if (!occurs) continue;
      if (s.pausedUntil && day.iso < s.pausedUntil) continue;
      const parsed = parseIso(day.iso);
      if (s.season && parsed && !inSeason(s.season, parsed.month, parsed.day)) continue;
      const startSec = midnight + ((h ?? 0) * 60 + (m ?? 0)) * 60;
      const done = startSec <= nowSec;
      if (!done && s.nextRunAt !== undefined && startSec < s.nextRunAt) continue;
      runs.push({ scheduleId: s.id, date: day.iso, startSec, time: s.startTime, done });
    }
  }
  return runs.sort((a, b) => a.startSec - b.startSec || a.scheduleId - b.scheduleId);
}

export type UpcomingDay = { date: string; label: string; runs: UpcomingRun[] };

/** The runs grouped by day, headed "Today", "Tomorrow, Wednesday", then the weekday. */
export function groupUpcoming(runs: UpcomingRun[], nowSec: number, posix: string): UpcomingDay[] {
  const today = localDay(nowSec, posix);
  const groups = new Map<string, UpcomingRun[]>();
  for (const r of runs) groups.set(r.date, [...(groups.get(r.date) ?? []), r]);
  return [...groups.entries()].map(([date, list]) => {
    const parsed = parseIso(date);
    const weekday = parsed
      ? new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay()
      : 0;
    const name = DAY_NAMES[(weekday + 6) % 7] ?? '';
    const first = list[0];
    const gap = first
      ? Math.round((localDay(first.startSec, posix).midnight - today.midnight) / SECONDS_IN_DAY)
      : 0;
    const label =
      gap === 0 ? 'Today' : gap === 1 ? `Tomorrow, ${name}` : gap < 7 ? name : shortDate(date);
    return { date, label, runs: list };
  });
}

/** "Greenhouse mist is paused, so it is not listed." For one or several. */
export function notListedNote(schedules: Schedule[], todayIso: string): string | undefined {
  const names = schedules
    .filter((s) => !isOn(s) || (s.pausedUntil !== undefined && s.pausedUntil > todayIso))
    .map((s) => s.name);
  if (names.length === 0) return undefined;
  if (names.length === 1) return `${names[0]} is paused, so it is not listed.`;
  const last = names[names.length - 1];
  return `${names.slice(0, -1).join(', ')} and ${last} are paused, so they are not listed.`;
}

// ---- What is wrong with a draft ----

export type DraftProblems = { days?: string; date?: string; zones?: string };

/** The things that stop a schedule being saved, each with the words for under its field. */
export function draftProblems(draft: Pick<ScheduleDraft, 'repeat' | 'zones'>): DraftProblems {
  const problems: DraftProblems = {};
  if (draft.repeat.type === RepeatType.Weekly && !draft.repeat.days.some(Boolean)) {
    problems.days = 'Choose at least one day';
  }
  if (draft.repeat.type === RepeatType.Once && !parseIso(draft.repeat.date)) {
    problems.date = 'Choose a date';
  }
  if (draft.zones.length === 0) problems.zones = 'Add at least one zone';
  return problems;
}

/** "Fix the two items above to save." */
export function fixNote(count: number): string {
  if (count <= 0) return '';
  return count === 1
    ? 'Fix the item above to save.'
    : `Fix the ${count === 2 ? 'two' : count} items above to save.`;
}

/** What to say about a run that will not finish well. Nothing blocks saving. */
export function warningNote(
  warning: ScheduleWarning,
  others: { name: string; time: string }[] = [],
): string | undefined {
  switch (warning) {
    case ScheduleWarning.EndsAfterMidnight:
      return 'This run ends after midnight.';
    case ScheduleWarning.OverlapsOtherSchedule: {
      const other = others[0];
      return other
        ? `This overlaps ${other.name} at ${other.time}. Extra zones wait in the queue.`
        : 'This overlaps another schedule. Extra zones wait in the queue.';
    }
    default:
      return undefined;
  }
}

/** The parts of a schedule that can change, named as the person sees them. */
const SECTIONS: [string, (a: ScheduleDraft, b: ScheduleDraft) => boolean][] = [
  ['the name', (a, b) => a.name !== b.name],
  ['the start time', (a, b) => a.startTime !== b.startTime],
  ['the days', (a, b) => JSON.stringify(a.repeat) !== JSON.stringify(b.repeat)],
  ['the water source', (a, b) => a.sourceId !== b.sourceId],
  ['the zones', (a, b) => JSON.stringify(a.zones) !== JSON.stringify(b.zones)],
  ['how many zones run at once', (a, b) => a.zonesAtOnce !== b.zonesAtOnce],
  ['the season', (a, b) => JSON.stringify(a.season) !== JSON.stringify(b.season)],
  ['the pause', (a, b) => a.pausedUntil !== b.pausedUntil],
];

/** What differs between two drafts, in the order they appear on the page. */
export function changedSections(before: ScheduleDraft, after: ScheduleDraft): string[] {
  return SECTIONS.filter(([, differs]) => differs(before, after)).map(([name]) => name);
}

/** "You changed the start time and the zones. Leaving now would lose them." */
export function changedSentence(sections: string[]): string {
  const list =
    sections.length <= 1
      ? (sections[0] ?? '')
      : `${sections.slice(0, -1).join(', ')} and ${sections[sections.length - 1]}`;
  return `You changed ${list}. Leaving now would lose ${sections.length === 1 ? 'it' : 'them'}.`;
}

/** A date some days on, "YYYY-MM-DD" to "YYYY-MM-DD". */
export function addDays(iso: string, n: number): string {
  const d = parseIso(iso);
  if (!d) return iso;
  const next = new Date(Date.UTC(d.year, d.month - 1, d.day + n));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

const minutesOf = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** The weekdays (Monday is 0) a repeat falls on, for comparing with another. */
function weekdaysOf(repeat: ScheduleDraft['repeat']): Set<number> {
  if (repeat.type === RepeatType.Weekly) {
    return new Set(repeat.days.flatMap((on, i) => (on ? [i] : [])));
  }
  const d = parseIso(repeat.date);
  return d
    ? new Set([(new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay() + 6) % 7])
    : new Set();
}

/** The first other schedule that has a run at the same time of day on a day this one runs. */
export function overlappingSchedule(
  draft: Pick<ScheduleDraft, 'startTime' | 'repeat' | 'zones' | 'zonesAtOnce'>,
  others: Schedule[],
  selfId: number | undefined,
): Schedule | undefined {
  if (draft.zones.length === 0) return undefined;
  const start = minutesOf(draft.startTime);
  const end = start + Math.ceil(elapsedSec(draft.zones, draft.zonesAtOnce) / 60);
  const mine = weekdaysOf(draft.repeat);
  return others.find((o) => {
    if (o.id === selfId || !isOn(o) || o.zones.length === 0) return false;
    if (![...weekdaysOf(o.repeat)].some((d) => mine.has(d))) return false;
    if (
      draft.repeat.type === RepeatType.Once &&
      o.repeat.type === RepeatType.Once &&
      draft.repeat.date !== o.repeat.date
    ) {
      return false;
    }
    const oStart = minutesOf(o.startTime);
    const oEnd = oStart + Math.ceil(elapsedSec(o.zones, o.zonesAtOnce) / 60);
    return start < oEnd && oStart < end;
  });
}

/** "5 January": the date in words without the weekday, for a sentence. */
export function longDateOf(iso: string): string {
  const d = parseIso(iso);
  return d ? `${d.day} ${monthName(d.month)}` : longDateLabel(iso);
}
