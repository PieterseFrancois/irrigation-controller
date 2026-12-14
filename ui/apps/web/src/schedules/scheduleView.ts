// SPDX-License-Identifier: MIT
import {
  RepeatType,
  type RunningItem,
  type Schedule,
  type Source,
  type SourceId,
} from '@irrigation/api';
import {
  isOn,
  localDay,
  nextRunLabel,
  onceLabel,
  inSeason,
  pausedUntilLabel,
  seasonLabel,
  zonesSummary,
} from './scheduleModel';

/** What a schedule's card says about its state. Always words as well as a colour or an icon. */
export enum StatusKind {
  Running = 'Running',
  Paused = 'Paused',
  OutOfSeason = 'OutOfSeason',
  Off = 'Off',
  Next = 'Next',
  None = 'None',
}

export type ScheduleStatus = { kind: StatusKind; text: string };

export type ScheduleView = {
  id: number;
  time: string;
  name: string;
  on: boolean;
  repeat: { kind: 'Days'; days: boolean[] } | { kind: 'Once'; label: string };
  /** Left out when there is one source, because then there is no choice to show. */
  source?: { id: SourceId; name: string; colour: string };
  summary: string;
  /** "1 Oct to 31 Mar", left out when it runs all year. */
  season?: string;
  status: ScheduleStatus;
};

/** Everything a card needs that is not in the schedule itself. */
export type ViewContext = {
  nowSec: number;
  posix: string;
  dualSource: boolean;
  sources: Map<number, Source>;
  running: RunningItem[];
};

/** "Running now, zone 1 of 2": the first of the schedule's zones that is running, by its place in the list. */
function runningText(s: Schedule, running: RunningItem[]): string | undefined {
  const mine = running.filter((r) => r.scheduleId === s.id);
  if (mine.length === 0) return undefined;
  const places = mine
    .map((r) => s.zones.findIndex((z) => z.zoneId === r.zoneId) + 1)
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
  const first = places[0];
  return first === undefined ? 'Running now' : `Running now, zone ${first} of ${s.zones.length}`;
}

export function scheduleView(s: Schedule, ctx: ViewContext): ScheduleView {
  const today = localDay(ctx.nowSec, ctx.posix).iso;
  const source = ctx.sources.get(s.sourceId);
  const running = runningText(s, ctx.running);
  const paused = pausedUntilLabel(s.pausedUntil, today);
  const month = Number(today.slice(5, 7));
  const day = Number(today.slice(8, 10));
  const outOfSeason = s.season && !inSeason(s.season, month, day);
  const next = nextRunLabel(s, ctx.nowSec, ctx.posix);
  const status: ScheduleStatus = running
    ? { kind: StatusKind.Running, text: running }
    : !isOn(s)
      ? { kind: StatusKind.Off, text: 'Switched off' }
      : paused
        ? { kind: StatusKind.Paused, text: paused }
        : outOfSeason && s.season
          ? {
              kind: StatusKind.OutOfSeason,
              text: `Starts ${seasonLabel(s.season).split(' to ')[0]}`,
            }
          : next
            ? { kind: StatusKind.Next, text: next }
            : { kind: StatusKind.None, text: 'No run coming' };
  return {
    id: s.id,
    time: s.startTime,
    name: s.name,
    on: isOn(s),
    repeat:
      s.repeat.type === RepeatType.Once
        ? { kind: 'Once', label: onceLabel(s.repeat.date) }
        : { kind: 'Days', days: s.repeat.days },
    ...(ctx.dualSource && source
      ? { source: { id: s.sourceId, name: source.name, colour: source.colour } }
      : {}),
    summary: zonesSummary(s.zones),
    ...(s.season ? { season: seasonLabel(s.season) } : {}),
    status,
  };
}

/** "Monday, Wednesday and Friday", for screen readers where the circles are drawn. */
export function daysSpoken(days: boolean[]): string {
  const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const on = names.filter((_, i) => days[i]);
  if (on.length === 0) return 'No days';
  if (on.length === 7) return 'Every day';
  if (on.length === 1) return on[0] ?? '';
  return `${on.slice(0, -1).join(', ')} and ${on[on.length - 1]}`;
}
