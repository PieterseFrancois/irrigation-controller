// SPDX-License-Identifier: MIT
import type { Limits, QueueItem, RunningItem, Settings, Source, SourceId } from '@irrigation/api';
import { willQueue } from '../startModel';

export type QueueEstimate = {
  id: number;
  /** When the zone should start, in controller seconds. Undefined if it can never start. */
  startAt: number | undefined;
  endAt: number | undefined;
};

type Active = { sourceId: SourceId; endsAt: number };

const asRunning = (a: Active): RunningItem => ({
  zoneId: 0,
  sourceId: a.sourceId,
  startedAt: 0,
  plannedSec: 0,
});

/**
 * When each waiting zone should start and finish, if everything runs for its full time and
 * nothing else is added. It plays the queue forward with the same rules the controller uses: a
 * waiting zone starts as soon as the zones at once limit, the valve supply, its source's own limit
 * and the one source at a time rule allow, and the first zone that can start goes first.
 */
export function estimateQueue(input: {
  nowSec: number;
  running: RunningItem[];
  queue: QueueItem[];
  settings: Pick<Settings, 'maxZonesAtOnce' | 'oneSourceAtATime'>;
  overrideActive: boolean;
  limits: Pick<Limits, 'maxValvesEnergised'>;
  sources: Source[];
}): QueueEstimate[] {
  const { nowSec, queue, settings, overrideActive, limits, sources } = input;
  let t = nowSec;
  let active: Active[] = input.running.map((r) => ({
    sourceId: r.sourceId,
    endsAt: r.startedAt + r.plannedSec,
  }));
  const pending = [...queue];
  const result = new Map<number, QueueEstimate>();

  const canStart = (item: QueueItem): boolean =>
    !willQueue(item.sourceId, active.map(asRunning), settings, overrideActive, limits, sources);

  while (pending.length > 0) {
    active = active.filter((a) => a.endsAt > t);
    let started = true;
    while (started) {
      const next = pending.find(canStart);
      started = next !== undefined;
      if (next) {
        pending.splice(pending.indexOf(next), 1);
        active.push({ sourceId: next.sourceId, endsAt: t + next.durationSec });
        result.set(next.id, { id: next.id, startAt: t, endAt: t + next.durationSec });
      }
    }
    if (pending.length === 0) break;
    const soonest = Math.min(...active.map((a) => a.endsAt));
    if (!Number.isFinite(soonest)) break; // nothing running and still blocked: it never starts
    t = soonest;
  }
  return queue.map((q) => result.get(q.id) ?? { id: q.id, startAt: undefined, endAt: undefined });
}

/**
 * The most zones at once the controller allows. It is fixed in the firmware from what the power
 * supply can hold open, and one source valve is always open with a zone. It does not depend on
 * how many zones are set up.
 */
export function maxZonesAtOnceAllowed(limits: Pick<Limits, 'maxValvesEnergised'>): number {
  return Math.max(1, limits.maxValvesEnergised - 1);
}

/** "Position 2 of 3". */
export function queuePosition(queue: QueueItem[], id: number): { position: number; of: number } {
  return { position: queue.findIndex((q) => q.id === id) + 1, of: queue.length };
}
