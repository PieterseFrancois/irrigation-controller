// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { QueueOrigin, RunResult, type Run } from '@irrigation/api';
import { lastStartsFrom, withRun } from './lastStarts';

let nextId = 1;
const run = (
  zoneId: number,
  plannedSec: number,
  sourceId: 1 | 2,
  result = RunResult.Completed,
): Run => ({
  id: nextId++,
  zoneId,
  zoneOutput: zoneId + 2,
  zoneName: `Zone ${zoneId}`,
  sourceId,
  origin: { type: QueueOrigin.Manual },
  startedAt: 0,
  startTimeReliable: true,
  plannedSec,
  actualSec: plannedSec,
  result,
});

describe('lastStartsFrom', () => {
  it("maps the controller's list by zone id", () => {
    const map = lastStartsFrom([
      { zoneId: 1, durationSec: 600, sourceId: 2 },
      { zoneId: 2, durationSec: 300, sourceId: 1 },
    ]);
    expect(map.get(1)).toEqual({ durationSec: 600, sourceId: 2 });
    expect(map.get(2)).toEqual({ durationSec: 300, sourceId: 1 });
    expect(map.has(3)).toBe(false);
  });

  it('is empty when no zone has run', () => {
    expect(lastStartsFrom([]).size).toBe(0);
  });
});

describe('withRun', () => {
  it('counts interrupted and no-flow runs, because they did start', () => {
    const empty = lastStartsFrom([]);
    expect(withRun(empty, run(1, 600, 1, RunResult.Interrupted)).has(1)).toBe(true);
    expect(withRun(empty, run(1, 600, 1, RunResult.NoFlow)).has(1)).toBe(true);
  });

  it('uses the time asked for when a run was stopped early', () => {
    const stopped = { ...run(1, 900, 1, RunResult.Stopped), actualSec: 120 };
    expect(withRun(lastStartsFrom([]), stopped).get(1)).toEqual({ durationSec: 900, sourceId: 1 });
  });

  it("replaces a zone's last start with a newer run, without changing the old map", () => {
    const before = lastStartsFrom([{ zoneId: 1, durationSec: 600, sourceId: 1 }]);
    const after = withRun(before, run(1, 300, 2));
    expect(after.get(1)).toEqual({ durationSec: 300, sourceId: 2 });
    expect(before.get(1)).toEqual({ durationSec: 600, sourceId: 1 });
  });

  it('ignores a rejected run', () => {
    const before = lastStartsFrom([{ zoneId: 1, durationSec: 600, sourceId: 1 }]);
    expect(withRun(before, run(1, 300, 2, RunResult.Rejected))).toBe(before);
    expect(withRun(before, run(1, 300, 2, RunResult.Skipped))).toBe(before);
  });
});
