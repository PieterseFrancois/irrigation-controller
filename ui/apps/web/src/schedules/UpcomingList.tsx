// SPDX-License-Identifier: MIT
import { Info } from 'lucide-preact';
import { SourceChip } from '@irrigation/components';
import type { Schedule, Source } from '@irrigation/api';
import { schedulesPath } from '../lib/schedulesRoute';
import { elapsedSec, groupUpcoming, notListedNote, upcomingRuns, localDay } from './scheduleModel';
import { formatDuration } from '../dashboard/model';
import type { Zone } from '@irrigation/api';

/** Days the Upcoming list looks ahead. */
export const UPCOMING_DAYS = 7;

/** "1 Front lawn left, 2 Front lawn right", in the schedule's own order, for the second line. */
function zoneNames(s: Schedule, zones: Map<number, Zone>): string {
  return s.zones
    .flatMap((step) => {
      const z = zones.get(step.zoneId);
      return z ? [`${z.output} ${z.name}`] : [];
    })
    .join(', ');
}

/**
 * The runs coming up, by day: the time, the schedule's name, its zones, and how long it takes. A
 * schedule that is paused or switched off is named at the end, so it is clear why it is missing.
 */
export function UpcomingList({
  schedules,
  zones,
  sources,
  dualSource,
  nowSec,
  posix,
}: {
  schedules: Schedule[];
  zones: Map<number, Zone>;
  sources: Map<number, Source>;
  dualSource: boolean;
  nowSec: number;
  posix: string;
}) {
  const byId = new Map(schedules.map((s) => [s.id, s]));
  const days = groupUpcoming(upcomingRuns(schedules, nowSec, UPCOMING_DAYS, posix), nowSec, posix);
  const note = notListedNote(schedules, localDay(nowSec, posix).iso);
  return (
    <div class="flex flex-col gap-4">
      {days.length === 0 ? (
        <p class="rounded-lg border border-edge bg-glass p-4 text-body text-text-muted">
          Nothing is coming up in the next week.
        </p>
      ) : null}
      {days.map((day) => (
        <section key={day.date} aria-label={day.label}>
          <h2 class="mb-2 px-1 text-overline text-text-muted uppercase">{day.label}</h2>
          <ul class="divide-y divide-edge rounded-lg border border-edge bg-glass px-4">
            {day.runs.map((run) => {
              const s = byId.get(run.scheduleId);
              if (!s) return null;
              const source = sources.get(s.sourceId);
              return (
                <li key={`${run.scheduleId}-${run.date}`}>
                  <a
                    href={schedulesPath.edit(s.id)}
                    class="flex min-h-[64px] items-center gap-3 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
                  >
                    <span class={`text-title tabular ${run.done ? 'text-text-muted' : ''}`}>
                      {run.time}
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="block truncate text-subheading">{s.name}</span>
                      <span class="block truncate text-secondary text-text-muted">
                        {zoneNames(s, zones)}
                      </span>
                    </span>
                    <span class="flex shrink-0 items-center gap-2 text-label">
                      {dualSource && source ? (
                        <SourceChip
                          sourceId={s.sourceId}
                          name={source.name}
                          colour={source.colour}
                        />
                      ) : null}
                      {formatDuration(elapsedSec(s.zones, s.zonesAtOnce))}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {note ? (
        <p class="flex items-start gap-2 text-secondary text-text-muted">
          <Info size={16} aria-hidden class="mt-0.5 shrink-0" />
          {note}
        </p>
      ) : null}
    </div>
  );
}
