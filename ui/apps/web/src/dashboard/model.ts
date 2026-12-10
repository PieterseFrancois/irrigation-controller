// SPDX-License-Identifier: MIT
import {
  AllowedWater,
  type Alert,
  type QueueItem,
  type RunningItem,
  type Source,
  type Zone,
} from '@irrigation/api';
import type { LastStart } from '../store/lastStarts';

export enum ZoneStateKind {
  Idle = 'Idle',
  Running = 'Running',
  Queued = 'Queued',
  Fault = 'Fault',
}

export type ZoneState =
  | { kind: ZoneStateKind.Idle }
  | { kind: ZoneStateKind.Running; item: RunningItem }
  | { kind: ZoneStateKind.Queued; item: QueueItem }
  | { kind: ZoneStateKind.Fault };

/** The alert code the controller raises when an output does not do what it was told. */
const OUTPUT_FAULT = 'OutputFault';

/** What a zone is doing right now. A fault wins, because a faulted zone must not be started. */
export function zoneState(
  zone: Zone,
  running: RunningItem[],
  queue: QueueItem[],
  alerts: Alert[],
): ZoneState {
  if (alerts.some((a) => a.code === OUTPUT_FAULT && a.params?.zoneOutput === zone.output)) {
    return { kind: ZoneStateKind.Fault };
  }
  const run = running.find((r) => r.zoneId === zone.id);
  if (run) return { kind: ZoneStateKind.Running, item: run };
  const waiting = queue.find((q) => q.zoneId === zone.id);
  if (waiting) return { kind: ZoneStateKind.Queued, item: waiting };
  return { kind: ZoneStateKind.Idle };
}

/** The source a zone is tied to, or undefined when it may use either. */
export function restrictedSource(zone: Zone, sources: Map<number, Source>): Source | undefined {
  if (zone.allowedWater === AllowedWater.FirstSourceOnly) return sources.get(1);
  if (zone.allowedWater === AllowedWater.SecondSourceOnly) return sources.get(2);
  return undefined;
}

/** What water a zone may use, in the user's own source names, or undefined with one source. */
export function allowedWaterLabel(
  zone: Zone,
  sources: Map<number, Source>,
  dualSource: boolean,
): string | undefined {
  if (!dualSource) return undefined;
  const only = restrictedSource(zone, sources);
  return only ? `${only.name} only` : 'Either source';
}

/** A run length for people: "20 min", "45 s", "6 min 40 s". */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  if (sec < 60) return `${sec} s`;
  const min = Math.floor(sec / 60);
  const rest = sec % 60;
  return rest === 0 ? `${min} min` : `${min} min ${rest} s`;
}

/**
 * The second line of a zone row. Source names are the user's own, never fixed words.
 * An idle zone that has run before shows what it ran with: "20 min, Recycled", or "10 min, Mains
 * only" when it is tied to one source. A zone that has never run shows what water it may use.
 */
export function zoneCaption(
  zone: Zone,
  state: ZoneState,
  sources: Map<number, Source>,
  dualSource: boolean,
  lastStart?: LastStart,
): string {
  switch (state.kind) {
    case ZoneStateKind.Fault:
      return 'Needs attention';
    case ZoneStateKind.Running:
      return `Running, ${sources.get(state.item.sourceId)?.name ?? ''}`.replace(/, $/, '');
    case ZoneStateKind.Queued:
      return `Waiting, ${sources.get(state.item.sourceId)?.name ?? ''}`.replace(/, $/, '');
    case ZoneStateKind.Idle: {
      const only = restrictedSource(zone, sources);
      if (lastStart) {
        const time = formatDuration(lastStart.durationSec);
        if (!dualSource) return time;
        const water = only ? `${only.name} only` : sources.get(lastStart.sourceId)?.name;
        return water ? `${time}, ${water}` : time;
      }
      return allowedWaterLabel(zone, sources, dualSource) ?? 'Ready';
    }
  }
}

/** The source to mark a zone row with: the one it is tied to, else the one it last used. */
export function zoneSourceMark(
  zone: Zone,
  sources: Map<number, Source>,
  dualSource: boolean,
  lastStart?: LastStart,
): Source | undefined {
  if (!dualSource) return undefined;
  return (
    restrictedSource(zone, sources) ?? (lastStart ? sources.get(lastStart.sourceId) : undefined)
  );
}

/** The one line that sums up the water: "2 running, 1 waiting". */
export function statusSummary(runningCount: number, waitingCount: number): string {
  if (runningCount === 0 && waitingCount === 0) return 'Nothing running';
  const parts: string[] = [];
  if (runningCount > 0) parts.push(`${runningCount} running`);
  if (waitingCount > 0) parts.push(`${waitingCount} waiting`);
  return parts.join(', ');
}

/** Minutes and seconds: 12:30, 4:05. Minutes are not padded, and a long run reads 60:00. */
export function formatClock(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
