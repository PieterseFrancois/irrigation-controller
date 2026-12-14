// SPDX-License-Identifier: MIT
import {
  AllowedWater,
  SourceSwitching,
  posixOffsetMin,
  type Limits,
  type RunningItem,
  type Settings,
  type Source,
  type SourceId,
  type Zone,
} from '@irrigation/api';
import type { LastStart } from '../store/lastStarts';

/** Used when a zone has never run. */
export const DEFAULT_START_SEC = 600;

export type StartChoice = { durationSec: number; sourceId: SourceId };

/** The sources a zone may use without the bypass. */
export function allowedSources(zone: Zone, dualSource: boolean): SourceId[] {
  if (!dualSource) return [1];
  switch (zone.allowedWater) {
    case AllowedWater.FirstSourceOnly:
      return [1];
    case AllowedWater.SecondSourceOnly:
      return [2];
    case AllowedWater.Either:
      return [1, 2];
  }
}

/**
 * What the start sheet opens with: what the zone last ran with, or 10 minutes on its first allowed
 * source. The time is kept within the limit, and the source within what the zone may use.
 */
export function defaultStart(
  zone: Zone,
  dualSource: boolean,
  limits: Limits,
  lastStart?: LastStart,
): StartChoice {
  const allowed = allowedSources(zone, dualSource);
  const wanted = lastStart?.durationSec ?? DEFAULT_START_SEC;
  const durationSec = Math.min(Math.max(wanted, 60), limits.maxRunSec);
  const sourceId =
    lastStart && allowed.includes(lastStart.sourceId) ? lastStart.sourceId : (allowed[0] ?? 1);
  return { durationSec, sourceId };
}

/**
 * How many valves would be open if one more zone started on this source: the running zones, this
 * zone, and one valve for each automatic source that has a zone running, this one included.
 */
export function valvesWith(sourceId: SourceId, running: RunningItem[], sources: Source[]): number {
  const open = new Set(running.map((r) => r.sourceId));
  open.add(sourceId);
  const sourceValves = [...open].filter(
    (id) => sources.find((s) => s.id === id)?.switching === SourceSwitching.Automatic,
  ).length;
  return running.length + 1 + sourceValves;
}

/**
 * The source the start form should use now. A source the zone may not use is only allowed while
 * the bypass is armed for it. If the bypass is cancelled or runs out, the choice falls back to an
 * allowed source, so the form can never offer a start that the controller would reject.
 */
export function effectiveSource(
  chosen: SourceId,
  allowed: SourceId[],
  armedFor: SourceId | undefined,
): SourceId {
  if (allowed.includes(chosen) || armedFor === chosen) return chosen;
  return allowed[0] ?? 1;
}

/**
 * Whether a start now would wait in the queue instead of running: the zones at once limit is
 * reached, the valve supply would be over its ceiling, the source's own limit is reached, or
 * another source is open and one source at a time is on without an override.
 */
export function willQueue(
  sourceId: SourceId,
  running: RunningItem[],
  settings: Pick<Settings, 'maxZonesAtOnce' | 'oneSourceAtATime'>,
  overrideActive: boolean,
  limits: Pick<Limits, 'maxValvesEnergised'>,
  sources: Source[],
): boolean {
  if (running.length >= settings.maxZonesAtOnce) return true;
  if (valvesWith(sourceId, running, sources) > limits.maxValvesEnergised) return true;
  const sourceLimit = sources.find((s) => s.id === sourceId)?.maxZonesAtOnce;
  if (
    sourceLimit !== undefined &&
    running.filter((r) => r.sourceId === sourceId).length >= sourceLimit
  ) {
    return true;
  }
  if (overrideActive || !settings.oneSourceAtATime) return false;
  return running.some((r) => r.sourceId !== sourceId);
}

/**
 * A time of day as "18:35", on the controller's clock. `posix` is the controller's time zone rule,
 * and UTC when it is not known yet.
 */
export function clockTime(sec: number, posix = 'UTC0'): string {
  const date = new Date((sec + posixOffsetMin(posix, sec) * 60) * 1000);
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** "Done at 18:35", on the controller's clock. */
export function doneAtLabel(nowSec: number, durationSec: number, posix = 'UTC0'): string {
  return `Done at ${clockTime(nowSec + durationSec, posix)}`;
}
