// SPDX-License-Identifier: MIT
import type { Schedule, Source, Zone } from '@irrigation/api';
import { formatDuration } from '../model';

/**
 * Is the next run close enough to remind about? From the reminder time before it until it starts.
 * Off (0) never shows it, and a run with no time (paused, or no zones) has nothing to show.
 */
export function reminderSecondsLeft(
  next: Schedule | null | undefined,
  nowSec: number,
  reminderMin: number,
): number | undefined {
  if (!next || next.nextRunAt === undefined || reminderMin <= 0) return undefined;
  const left = next.nextRunAt - nowSec;
  return left > 0 && left <= reminderMin * 60 ? left : undefined;
}

/** "in 12 min", or "in 45 s" in the last minute. Minutes round up, so it never shows 0 min. */
export function countdownText(secondsLeft: number): string {
  const sec = Math.max(0, Math.round(secondsLeft));
  return sec < 60 ? `in ${sec} s` : `in ${Math.ceil(sec / 60)} min`;
}

/** The start time shown in the question, in the controller's own time, as the schedule has it. */
export function runTimeLabel(schedule: Schedule): string {
  return schedule.startTime;
}

/** How many zones are named before the rest are folded into "and 3 more". */
const NAMED = 2;

/**
 * One line about what the run will do, in the user's own names:
 * "1 Front lawn left, then 2 Front lawn right, 20 min each on Mains".
 * With one source the source is left out. Several zones at once are described as a number,
 * because there is no order to give.
 */
export function runSummary(
  schedule: Schedule,
  zones: Map<number, Zone>,
  sources: Map<number, Source>,
  dualSource: boolean,
): string {
  const steps = schedule.zones.flatMap((step) => {
    const zone = zones.get(step.zoneId);
    return zone ? [{ label: `${zone.output} ${zone.name}`, durationSec: step.durationSec }] : [];
  });
  if (steps.length === 0) return '';

  const source = dualSource ? sources.get(schedule.sourceId) : undefined;
  const onSource = source ? ` on ${source.name}` : '';
  const sameTime = steps.every((s) => s.durationSec === steps[0]?.durationSec);
  const each = steps[0] ? formatDuration(steps[0].durationSec) : '';

  if (schedule.zonesAtOnce > 1 && steps.length > 1) {
    const how = `${steps.length} zones, ${schedule.zonesAtOnce} at a time`;
    return `Runs ${how}${sameTime ? `, ${each} each` : ''}${onSource}`;
  }

  const named = steps.slice(0, NAMED);
  const more = steps.length - named.length;
  if (steps.length === 1 && steps[0]) {
    return `Runs ${steps[0].label} for ${each}${onSource}`;
  }
  const parts = named.map((s) =>
    sameTime ? s.label : `${s.label} for ${formatDuration(s.durationSec)}`,
  );
  const list = parts.join(', then ');
  const tail = more > 0 ? `, and ${more} more` : '';
  return `Runs ${list}${tail}${sameTime ? `, ${each} each` : ''}${onSource}`;
}
