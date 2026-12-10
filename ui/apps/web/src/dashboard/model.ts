// SPDX-License-Identifier: MIT
import {
  AllowedWater,
  ErrorCode,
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
}

export type ZoneState =
  | { kind: ZoneStateKind.Idle }
  | { kind: ZoneStateKind.Running; item: RunningItem }
  | { kind: ZoneStateKind.Queued; item: QueueItem };

/**
 * What a zone is doing right now. There is no per-zone fault: the controller has no way to sense a
 * valve. A failure of its own output hardware is a controller error instead (see controllerFault).
 */
export function zoneState(zone: Zone, running: RunningItem[], queue: QueueItem[]): ZoneState {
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
    case ZoneStateKind.Running:
      return `Running, ${sources.get(state.item.sourceId)?.name ?? ''}`.replace(/, $/, '');
    case ZoneStateKind.Queued: {
      const time = formatDuration(state.item.durationSec);
      const water = dualSource ? sources.get(state.item.sourceId)?.name : undefined;
      return water ? `Waiting, ${time}, ${water}` : `Waiting, ${time}`;
    }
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

/** The time left as whole minutes and seconds, for the big "12 min 30 sec" figure. */
export function splitClock(totalSec: number): { min: number; sec: number } {
  const sec = Math.max(0, Math.floor(totalSec));
  return { min: Math.floor(sec / 60), sec: sec % 60 };
}

/** How far through a run is, from 0 to 1. */
export function runProgress(item: RunningItem, nowSec: number): number {
  if (item.plannedSec <= 0) return 1;
  return Math.min(1, Math.max(0, (nowSec - item.startedAt) / item.plannedSec));
}

/**
 * The controller error, if its outputs cannot be trusted: an output or expander failure, or one
 * that has latched until a person clears it. While it is active no zone may start.
 */
export function controllerFault(alerts: Alert[]): Alert | undefined {
  return alerts.find(
    (a) => a.code === ErrorCode.OutputFault || a.code === ErrorCode.OutputFaultLatched,
  );
}

/** A run length as a big figure and a small unit: 15 min, 6:40 min, 45 sec. */
export function durationFigure(totalSec: number): { value: string; unit: string } {
  const sec = Math.max(0, Math.round(totalSec));
  if (sec < 60) return { value: String(sec), unit: 'sec' };
  const min = Math.floor(sec / 60);
  const rest = sec % 60;
  return {
    value: rest === 0 ? String(min) : `${min}:${String(rest).padStart(2, '0')}`,
    unit: 'min',
  };
}

const zones = (n: number): string => `${n} ${n === 1 ? 'zone' : 'zones'}`;

/** What Stop all will do, in words: "This stops 2 running zones and clears 1 waiting zone." */
export function stopAllSummary(runningCount: number, waitingCount: number): string {
  if (runningCount === 0 && waitingCount === 0) return 'Nothing is running or waiting right now.';
  const parts: string[] = [];
  if (runningCount > 0) parts.push(`stops ${zones(runningCount)} running`);
  if (waitingCount > 0) parts.push(`clears ${zones(waitingCount)} waiting`);
  return `This ${parts.join(' and ')}.`;
}
