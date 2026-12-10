// SPDX-License-Identifier: MIT
import { RunResult, type Run, type SourceId, type ZoneLastStart } from '@irrigation/api';

/** What a zone was last started with: the time asked for, and the water it used. */
export type LastStart = { durationSec: number; sourceId: SourceId };

/**
 * A rejected start never ran, and a skipped schedule step never started, so neither counts.
 * The controller applies the same rule when it builds its list.
 */
function counts(run: Run): boolean {
  return run.result !== RunResult.Rejected && run.result !== RunResult.Skipped;
}

/** The controller's list as a map by zone id. */
export function lastStartsFrom(entries: ZoneLastStart[]): Map<number, LastStart> {
  return new Map(
    entries.map((e) => [e.zoneId, { durationSec: e.durationSec, sourceId: e.sourceId }]),
  );
}

/** The same map after one more finished run, which is newer than everything in it. */
export function withRun(current: Map<number, LastStart>, run: Run): Map<number, LastStart> {
  if (!counts(run)) return current;
  return new Map(current).set(run.zoneId, {
    durationSec: run.plannedSec,
    sourceId: run.sourceId,
  });
}
