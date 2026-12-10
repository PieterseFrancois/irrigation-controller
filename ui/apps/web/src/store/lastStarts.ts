// SPDX-License-Identifier: MIT
import { RunResult, type Run, type SourceId } from '@irrigation/api';

/** What a zone was last started with: the time asked for, and the water it used. */
export type LastStart = { durationSec: number; sourceId: SourceId };

/** A rejected start never ran, and a skipped schedule step never started, so neither counts. */
function counts(run: Run): boolean {
  return run.result !== RunResult.Rejected && run.result !== RunResult.Skipped;
}

/**
 * The last start for each zone, from runs listed newest first. It uses the time that was asked
 * for, not the time it ran: stopping a run early does not change what the zone is set to.
 */
export function lastStartsFrom(runsNewestFirst: Run[]): Map<number, LastStart> {
  const result = new Map<number, LastStart>();
  for (const run of runsNewestFirst) {
    if (counts(run) && !result.has(run.zoneId)) {
      result.set(run.zoneId, { durationSec: run.plannedSec, sourceId: run.sourceId });
    }
  }
  return result;
}

/** The same map after one more finished run, which is newer than everything in it. */
export function withRun(current: Map<number, LastStart>, run: Run): Map<number, LastStart> {
  if (!counts(run)) return current;
  return new Map(current).set(run.zoneId, {
    durationSec: run.plannedSec,
    sourceId: run.sourceId,
  });
}
