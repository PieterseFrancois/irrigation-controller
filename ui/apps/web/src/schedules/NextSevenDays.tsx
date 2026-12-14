// SPDX-License-Identifier: MIT
import { Check } from 'lucide-preact';
import { SourceChip } from '@irrigation/components';
import type { Schedule, Source } from '@irrigation/api';
import { schedulesPath } from '../lib/schedulesRoute';
import { localDay, upcomingRuns, type UpcomingRun } from './scheduleModel';

const DAYS = 7;
const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The first word of a name, to fit a small chip: "Back lawns" is "Back". */
const firstWord = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/**
 * The week ahead as a column for each day, for a tablet. Today comes first, with a tick on what
 * has already run. Each run is a chip with its time and the first word of the schedule's name.
 */
export function NextSevenDays({
  schedules,
  sources,
  dualSource,
  nowSec,
  posix,
}: {
  schedules: Schedule[];
  sources: Map<number, Source>;
  dualSource: boolean;
  nowSec: number;
  posix: string;
}) {
  const byId = new Map(schedules.map((s) => [s.id, s]));
  const runs = upcomingRuns(schedules, nowSec, DAYS, posix);
  const today = localDay(nowSec, posix);
  const columns = Array.from({ length: DAYS }, (_, i) => {
    const day = localDay(today.midnight + i * 86_400 + 12 * 3600, posix);
    return { iso: day.iso, weekday: day.weekday, runs: runs.filter((r) => r.date === day.iso) };
  });
  const dayOfMonth = (iso: string) => Number(iso.slice(8, 10));

  function chip(run: UpcomingRun) {
    const s = byId.get(run.scheduleId);
    if (!s) return null;
    const source = sources.get(s.sourceId);
    return (
      <li key={`${run.scheduleId}-${run.date}`}>
        <a
          href={schedulesPath.edit(s.id)}
          aria-label={`${s.name}, ${run.time}${run.done ? ', done' : ''}`}
          class={`flex min-h-10 items-center gap-1.5 rounded-md border border-edge bg-glass px-1.5 py-1 text-label hover:bg-edge focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text ${
            run.done ? 'text-text-muted' : ''
          }`}
        >
          {run.done ? (
            <Check size={14} aria-hidden class="shrink-0" />
          ) : dualSource && source ? (
            <SourceChip sourceId={s.sourceId} name={source.name} colour={source.colour} />
          ) : null}
          <span class="flex min-w-0 flex-col leading-tight">
            <span class="tabular">{run.time}</span>
            <span class="truncate text-secondary">{firstWord(s.name)}</span>
          </span>
        </a>
      </li>
    );
  }

  return (
    <section aria-label="Next 7 days">
      <h2 class="mb-2 px-1 text-overline text-text-muted uppercase">Next 7 days</h2>
      <div class="grid grid-cols-7 gap-1.5 rounded-lg border border-edge bg-glass p-2.5 lg:gap-2 lg:p-3">
        {columns.map((col, i) => (
          <div key={col.iso} class="flex min-w-0 flex-col gap-2">
            <p class="flex items-center gap-1 px-1 text-label">
              {i === 0 ? (
                <span class="rounded-pill bg-light-fill px-2 py-0.5 text-on-light">Today</span>
              ) : (
                <span>{SHORT_DAYS[col.weekday]}</span>
              )}
              <span class="text-text-muted">{dayOfMonth(col.iso)}</span>
            </p>
            <ul class="flex flex-col gap-2">{col.runs.map(chip)}</ul>
          </div>
        ))}
      </div>
    </section>
  );
}
