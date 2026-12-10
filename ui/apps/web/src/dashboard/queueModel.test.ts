// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  QueueOrigin,
  SourceSwitching,
  type QueueItem,
  type RunningItem,
  type Source,
} from '@irrigation/api';
import { estimateQueue, maxZonesAtOnceAllowed, queuePosition } from './queueModel';

const source = (id: 1 | 2): Source => ({
  id,
  name: `S${id}`,
  icon: 'Droplet',
  colour: '#fff',
  switching: SourceSwitching.Automatic,
  output: id,
  flowMeter: false,
  rev: 1,
});
const sources = [source(1), source(2)];
const run = (sourceId: 1 | 2, startedAt: number, plannedSec: number): RunningItem => ({
  zoneId: 9,
  sourceId,
  startedAt,
  plannedSec,
});
const wait = (id: number, sourceId: 1 | 2, durationSec: number): QueueItem => ({
  id,
  zoneId: id,
  sourceId,
  durationSec,
  origin: QueueOrigin.Manual,
});
const base = {
  nowSec: 1000,
  settings: { maxZonesAtOnce: 2, oneSourceAtATime: true },
  overrideActive: false,
  limits: { maxValvesEnergised: 8 },
  sources,
};

describe('estimateQueue', () => {
  it('starts a waiting zone when the other source finishes', () => {
    const [a] = estimateQueue({ ...base, running: [run(2, 900, 300)], queue: [wait(1, 1, 600)] });
    expect(a).toEqual({ id: 1, startAt: 1200, endAt: 1800 });
  });

  it('starts at once if nothing blocks it', () => {
    const [a] = estimateQueue({ ...base, running: [], queue: [wait(1, 1, 600)] });
    expect(a).toEqual({ id: 1, startAt: 1000, endAt: 1600 });
  });

  it('waits for a slot when the zones at once limit is reached', () => {
    const running = [run(1, 1000, 300), run(1, 1000, 600)];
    const [a] = estimateQueue({ ...base, running, queue: [wait(1, 1, 120)] });
    expect(a?.startAt).toBe(1300); // the first of the two finishes
  });

  it('lets later zones start together when the rules allow', () => {
    const queue = [wait(1, 1, 600), wait(2, 1, 300), wait(3, 1, 300)];
    const [a, b, c] = estimateQueue({ ...base, running: [run(2, 1000, 200)], queue });
    expect(a?.startAt).toBe(1200);
    expect(b?.startAt).toBe(1200); // two at once on the same source
    expect(c?.startAt).toBe(1500); // waits for the shorter one
  });

  it('lets a zone on the free source jump ahead of one that is blocked', () => {
    // Source 2 is running, so the first waiting zone (source 1) waits, but the second (source 2) runs.
    const queue = [wait(1, 1, 600), wait(2, 2, 300)];
    const [a, b] = estimateQueue({ ...base, running: [run(2, 1000, 400)], queue });
    expect(b?.startAt).toBe(1000);
    expect(a?.startAt).toBe(1400);
  });

  it('starts everything together with the override on', () => {
    const [a] = estimateQueue({
      ...base,
      overrideActive: true,
      running: [run(2, 1000, 900)],
      queue: [wait(1, 1, 600)],
    });
    expect(a?.startAt).toBe(1000);
  });

  it('says a zone that can never start has no time', () => {
    const [a] = estimateQueue({
      ...base,
      limits: { maxValvesEnergised: 1 },
      running: [],
      queue: [wait(1, 1, 600)],
    });
    expect(a).toEqual({ id: 1, startAt: undefined, endAt: undefined });
  });

  it('returns one estimate for each waiting zone, in queue order', () => {
    const queue = [wait(5, 1, 60), wait(6, 1, 60)];
    expect(estimateQueue({ ...base, running: [], queue }).map((e) => e.id)).toEqual([5, 6]);
  });
});

describe('maxZonesAtOnceAllowed', () => {
  it('is the lower of the zones and what the valve supply holds, leaving a source valve', () => {
    expect(maxZonesAtOnceAllowed(14, { maxValvesEnergised: 6 })).toBe(5);
    expect(maxZonesAtOnceAllowed(3, { maxValvesEnergised: 6 })).toBe(3);
  });

  it('is never below one', () => {
    expect(maxZonesAtOnceAllowed(0, { maxValvesEnergised: 6 })).toBe(1);
    expect(maxZonesAtOnceAllowed(5, { maxValvesEnergised: 1 })).toBe(1);
  });
});

describe('queuePosition', () => {
  it('counts from one', () => {
    const queue = [wait(4, 1, 1), wait(7, 1, 1), wait(9, 1, 1)];
    expect(queuePosition(queue, 7)).toEqual({ position: 2, of: 3 });
    expect(queuePosition(queue, 99)).toEqual({ position: 0, of: 3 });
  });
});
