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
  it('takes the newest run for each zone', () => {
    const map = lastStartsFrom([run(1, 600, 2), run(1, 1200, 1), run(2, 300, 1)]);
    expect(map.get(1)).toEqual({ durationSec: 600, sourceId: 2 });
    expect(map.get(2)).toEqual({ durationSec: 300, sourceId: 1 });
  });

  it('uses the time asked for when a run was stopped early', () => {
    const stopped = { ...run(1, 900, 1, RunResult.Stopped), actualSec: 120 };
    expect(lastStartsFrom([stopped]).get(1)).toEqual({ durationSec: 900, sourceId: 1 });
  });

  it('skips rejected and skipped runs, falling back to the one before', () => {
    const map = lastStartsFrom([
      run(1, 111, 2, RunResult.Rejected),
      run(1, 222, 2, RunResult.Skipped),
      run(1, 600, 1),
    ]);
    expect(map.get(1)).toEqual({ durationSec: 600, sourceId: 1 });
  });

  it('has nothing for a zone that has never run, or only ever been rejected', () => {
    const map = lastStartsFrom([run(2, 111, 1, RunResult.Rejected)]);
    expect(map.has(1)).toBe(false);
    expect(map.has(2)).toBe(false);
  });

  it('counts interrupted and no-flow runs, because they did start', () => {
    expect(lastStartsFrom([run(1, 600, 1, RunResult.Interrupted)]).has(1)).toBe(true);
    expect(lastStartsFrom([run(1, 600, 1, RunResult.NoFlow)]).has(1)).toBe(true);
  });
});

describe('withRun', () => {
  it("replaces a zone's last start with a newer run, without changing the old map", () => {
    const before = lastStartsFrom([run(1, 600, 1)]);
    const after = withRun(before, run(1, 300, 2));
    expect(after.get(1)).toEqual({ durationSec: 300, sourceId: 2 });
    expect(before.get(1)).toEqual({ durationSec: 600, sourceId: 1 });
  });

  it('ignores a rejected run', () => {
    const before = lastStartsFrom([run(1, 600, 1)]);
    expect(withRun(before, run(1, 300, 2, RunResult.Rejected))).toBe(before);
  });
});
