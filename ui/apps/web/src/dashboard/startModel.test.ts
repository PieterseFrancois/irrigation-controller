// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { AllowedWater, type RunningItem, type Zone } from '@irrigation/api';
import {
  DEFAULT_START_SEC,
  allowedSources,
  defaultStart,
  doneAtLabel,
  willQueue,
} from './startModel';

const zone = (allowedWater = AllowedWater.Either): Zone => ({
  id: 1,
  output: 3,
  name: 'Front lawn',
  allowedWater,
  rev: 1,
});
const limits = { maxRunSec: 3600, outputCount: 17, nameMaxLength: 24 };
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
  it('starts straight away when nothing is running', () => {
    expect(willQueue(1, [], settings, false)).toBe(false);
  });

  it('queues when the zones at once limit is reached, whatever the source', () => {
    expect(willQueue(1, [running(1), running(1)], settings, false)).toBe(true);
    expect(willQueue(1, [running(1), running(1)], settings, true)).toBe(true);
  });

  it('queues when the other source is open, unless override is on or the rule is off', () => {
    expect(willQueue(1, [running(2)], settings, false)).toBe(true);
    expect(willQueue(1, [running(2)], settings, true)).toBe(false);
    expect(willQueue(1, [running(2)], { ...settings, oneSourceAtATime: false }, false)).toBe(false);
  });

  it('runs alongside a zone on the same source', () => {
    expect(willQueue(1, [running(1)], settings, false)).toBe(false);
  });
});

describe('doneAtLabel', () => {
  it('adds the time to the clock', () => {
    const noon = Date.UTC(2027, 0, 15, 12, 0, 0) / 1000;
    expect(doneAtLabel(noon, 15 * 60)).toBe('Done at 12:15');
    expect(doneAtLabel(noon, 13 * 3600)).toBe('Done at 01:00');
  });
});
