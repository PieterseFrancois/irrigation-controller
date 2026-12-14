// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  AllowedWater,
  SourceSwitching,
  type RunningItem,
  type Source,
  type Zone,
} from '@irrigation/api';
import {
  DEFAULT_START_SEC,
  allowedSources,
  clockTime,
  defaultStart,
  doneAtLabel,
  effectiveSource,
  willQueue,
} from './startModel';

const zone = (allowedWater = AllowedWater.Either): Zone => ({
  id: 1,
  output: 3,
  name: 'Front lawn',
  allowedWater,
  rev: 1,
});
const limits = { maxRunSec: 3600, outputCount: 17, nameMaxLength: 24, maxValvesEnergised: 6 };
const source = (id: 1 | 2, extra: Partial<Source> = {}): Source => ({
  id,
  name: `Source ${id}`,
  icon: 'Droplet',
  colour: '#fff',
  switching: SourceSwitching.Automatic,
  output: id,
  flowMeter: false,
  rev: 1,
  ...extra,
});
const sources = [source(1), source(2)];
const ceiling = { maxValvesEnergised: 6 };
const running = (sourceId: 1 | 2): RunningItem => ({
  zoneId: 9,
  sourceId,
  startedAt: 0,
  plannedSec: 60,
});
const settings = { maxZonesAtOnce: 2, oneSourceAtATime: true };

describe('allowedSources', () => {
  it('follows the zone, and is only the first source with one source', () => {
    expect(allowedSources(zone(AllowedWater.Either), true)).toEqual([1, 2]);
    expect(allowedSources(zone(AllowedWater.FirstSourceOnly), true)).toEqual([1]);
    expect(allowedSources(zone(AllowedWater.SecondSourceOnly), true)).toEqual([2]);
    expect(allowedSources(zone(AllowedWater.SecondSourceOnly), false)).toEqual([1]);
  });
});

describe('defaultStart', () => {
  it('uses what the zone last ran with', () => {
    expect(defaultStart(zone(), true, limits, { durationSec: 1200, sourceId: 2 })).toEqual({
      durationSec: 1200,
      sourceId: 2,
    });
  });

  it('uses 10 minutes and the first allowed source for a zone that never ran', () => {
    expect(defaultStart(zone(), true, limits)).toEqual({
      durationSec: DEFAULT_START_SEC,
      sourceId: 1,
    });
    expect(defaultStart(zone(AllowedWater.SecondSourceOnly), true, limits)).toEqual({
      durationSec: DEFAULT_START_SEC,
      sourceId: 2,
    });
  });

  it('does not offer a source the zone may no longer use', () => {
    const last = { durationSec: 600, sourceId: 2 as const };
    expect(defaultStart(zone(AllowedWater.FirstSourceOnly), true, limits, last).sourceId).toBe(1);
    expect(defaultStart(zone(), false, limits, last).sourceId).toBe(1);
  });

  it('keeps the time within the limit', () => {
    expect(defaultStart(zone(), true, limits, { durationSec: 9000, sourceId: 1 }).durationSec).toBe(
      3600,
    );
    expect(defaultStart(zone(), true, limits, { durationSec: 5, sourceId: 1 }).durationSec).toBe(
      60,
    );
  });
});

describe('willQueue', () => {
  const queue = (
    sourceId: 1 | 2,
    runningNow: RunningItem[],
    overrides: Partial<typeof settings> = {},
    override = false,
    limit = ceiling,
    all = sources,
  ) => willQueue(sourceId, runningNow, { ...settings, ...overrides }, override, limit, all);

  it('starts straight away when nothing is running', () => {
    expect(queue(1, [])).toBe(false);
  });

  it('queues when the zones at once limit is reached, whatever the source', () => {
    expect(queue(1, [running(1), running(1)])).toBe(true);
    expect(queue(1, [running(1), running(1)], {}, true)).toBe(true);
  });

  it('queues when the other source is open, unless override is on or the rule is off', () => {
    expect(queue(1, [running(2)])).toBe(true);
    expect(queue(1, [running(2)], {}, true)).toBe(false);
    expect(queue(1, [running(2)], { oneSourceAtATime: false })).toBe(false);
  });

  it('runs alongside a zone on the same source', () => {
    expect(queue(1, [running(1)])).toBe(false);
  });

  it('queues when the valve supply would be over its ceiling, counting open source valves', () => {
    // Two zones on one source: 2 zones + 1 new zone + 1 source valve = 4 valves.
    const two = [running(1), running(1)];
    const roomy = { maxZonesAtOnce: 9 };
    expect(queue(1, two, roomy, false, { maxValvesEnergised: 4 })).toBe(false);
    expect(queue(1, two, roomy, false, { maxValvesEnergised: 3 })).toBe(true);
    // With the override on, a second source valve is open as well: 1 + 1 + 2 = 4.
    expect(queue(2, [running(1)], roomy, true, { maxValvesEnergised: 3 })).toBe(true);
    expect(queue(2, [running(1)], roomy, true, { maxValvesEnergised: 4 })).toBe(false);
  });

  it('does not count a manual source, which has no valve to energise', () => {
    const manual = [source(1, { switching: SourceSwitching.Manual }), source(2)];
    expect(queue(1, [], {}, false, { maxValvesEnergised: 1 }, manual)).toBe(false);
    expect(queue(1, [], {}, false, { maxValvesEnergised: 1 }, sources)).toBe(true);
  });

  it('queues when the source has its own limit and it is reached', () => {
    const limited = [source(1, { maxZonesAtOnce: 1 }), source(2)];
    expect(queue(1, [running(1)], { maxZonesAtOnce: 3 }, false, ceiling, limited)).toBe(true);
    expect(queue(2, [], { maxZonesAtOnce: 3 }, false, ceiling, limited)).toBe(false);
  });
});

describe('doneAtLabel', () => {
  it('adds the time to the clock', () => {
    const noon = Date.UTC(2027, 0, 15, 12, 0, 0) / 1000;
    expect(doneAtLabel(noon, 15 * 60)).toBe('Done at 12:15');
    expect(doneAtLabel(noon, 13 * 3600)).toBe('Done at 01:00');
  });
});

describe('clock times on the controllers zone', () => {
  it('shows a time in the controllers zone, not UTC, once the zone is known', () => {
    const noonUtc = Date.UTC(2027, 0, 15, 12, 0, 0) / 1000;
    expect(clockTime(noonUtc, 'SAST-2')).toBe('14:00');
    expect(clockTime(noonUtc)).toBe('12:00');
    expect(doneAtLabel(noonUtc, 15 * 60, 'SAST-2')).toBe('Done at 14:15');
  });
});

describe('clockTime', () => {
  it('writes the time of day with two digits each', () => {
    expect(clockTime(Date.UTC(2027, 0, 15, 6, 5, 0) / 1000)).toBe('06:05');
    expect(clockTime(Date.UTC(2027, 0, 15, 23, 59, 59) / 1000)).toBe('23:59');
  });
});

describe('effectiveSource', () => {
  it('keeps an allowed source', () => {
    expect(effectiveSource(1, [1], undefined)).toBe(1);
    expect(effectiveSource(2, [1, 2], undefined)).toBe(2);
  });

  it('keeps a source that is not allowed only while the bypass is armed for it', () => {
    expect(effectiveSource(2, [1], 2)).toBe(2);
  });

  it('falls back to an allowed source when the bypass is cancelled or has run out', () => {
    expect(effectiveSource(2, [1], undefined)).toBe(1);
    expect(effectiveSource(1, [2], undefined)).toBe(2);
  });

  it('falls back when the bypass is armed for the other source', () => {
    expect(effectiveSource(2, [1], 1)).toBe(1);
  });
});
