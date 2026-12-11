// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  AllowedWater,
  RepeatType,
  SourceSwitching,
  type Schedule,
  type Source,
  type Zone,
} from '@irrigation/api';
import { countdownText, reminderSecondsLeft, runSummary } from './reminderModel';

const NOW = 1_800_000_000;

const schedule = (over: Partial<Schedule> = {}): Schedule => ({
  id: 1,
  name: 'Morning',
  startTime: '18:30',
  repeat: { type: RepeatType.Weekly, days: [true, true, true, true, true, true, true] },
  sourceId: 1,
  zones: [
    { zoneId: 1, durationSec: 1200 },
    { zoneId: 2, durationSec: 1200 },
  ],
  zonesAtOnce: 1,
  rev: 1,
  nextRunAt: NOW + 720,
  ...over,
});

const zone = (id: number, name: string): Zone => ({
  id,
  output: id,
  name,
  allowedWater: AllowedWater.Either,
  rev: 1,
});
const zones = new Map(
  [
    zone(1, 'Front lawn left'),
    zone(2, 'Front lawn right'),
    zone(3, 'Hedge'),
    zone(4, 'Herbs'),
    zone(5, 'Veg beds'),
  ].map((z) => [z.id, z]),
);
const source = (id: 1 | 2, name: string): Source => ({
  id,
  name,
  icon: 'Droplet',
  colour: '#9dd3ff',
  switching: SourceSwitching.Automatic,
  output: id,
  flowMeter: false,
  rev: 1,
});
const sources = new Map([
  [1, source(1, 'Mains')],
  [2, source(2, 'Recycled')],
]);

describe('reminderSecondsLeft', () => {
  it('shows from the reminder time before the run until it starts', () => {
    expect(reminderSecondsLeft(schedule({ nextRunAt: NOW + 15 * 60 }), NOW, 15)).toBe(900);
    expect(
      reminderSecondsLeft(schedule({ nextRunAt: NOW + 15 * 60 + 1 }), NOW, 15),
    ).toBeUndefined();
    expect(reminderSecondsLeft(schedule({ nextRunAt: NOW + 1 }), NOW, 15)).toBe(1);
  });

  it('is gone once the run has started', () => {
    expect(reminderSecondsLeft(schedule({ nextRunAt: NOW }), NOW, 15)).toBeUndefined();
    expect(reminderSecondsLeft(schedule({ nextRunAt: NOW - 5 }), NOW, 15)).toBeUndefined();
  });

  it('never shows when the reminder is off', () => {
    expect(reminderSecondsLeft(schedule({ nextRunAt: NOW + 30 }), NOW, 0)).toBeUndefined();
  });

  it('has nothing to show for no schedule, or one with no coming run', () => {
    expect(reminderSecondsLeft(null, NOW, 15)).toBeUndefined();
    expect(reminderSecondsLeft(schedule({ nextRunAt: undefined }), NOW, 15)).toBeUndefined();
  });
});

describe('countdownText', () => {
  it.each([
    [720, 'in 12 min'],
    [661, 'in 12 min'],
    [60, 'in 1 min'],
    [59, 'in 59 s'],
    [1, 'in 1 s'],
  ])('%s s reads %s', (sec, text) => {
    expect(countdownText(sec)).toBe(text);
  });
});

describe('runSummary', () => {
  it('lists zones in order with one time, on the source', () => {
    expect(runSummary(schedule(), zones, sources, true)).toBe(
      'Runs 1 Front lawn left, then 2 Front lawn right, 20 min each on Mains',
    );
  });

  it('leaves the source out with one source', () => {
    expect(runSummary(schedule(), zones, sources, false)).toBe(
      'Runs 1 Front lawn left, then 2 Front lawn right, 20 min each',
    );
  });

  it("uses the user's name for the second source", () => {
    expect(runSummary(schedule({ sourceId: 2 }), zones, sources, true)).toContain('on Recycled');
  });

  it('gives each time when they differ', () => {
    const s = schedule({
      zones: [
        { zoneId: 1, durationSec: 1200 },
        { zoneId: 3, durationSec: 600 },
      ],
    });
    expect(runSummary(s, zones, sources, true)).toBe(
      'Runs 1 Front lawn left for 20 min, then 3 Hedge for 10 min on Mains',
    );
  });

  it('folds the rest into "and N more"', () => {
    const s = schedule({
      zones: [1, 2, 3, 4, 5].map((zoneId) => ({ zoneId, durationSec: 600 })),
    });
    expect(runSummary(s, zones, sources, true)).toBe(
      'Runs 1 Front lawn left, then 2 Front lawn right, and 3 more, 10 min each on Mains',
    );
  });

  it('says how many at once when several run together', () => {
    const s = schedule({ zonesAtOnce: 2 });
    expect(runSummary(s, zones, sources, true)).toBe(
      'Runs 2 zones, 2 at a time, 20 min each on Mains',
    );
  });

  it('describes a single zone', () => {
    const s = schedule({ zones: [{ zoneId: 4, durationSec: 300 }] });
    expect(runSummary(s, zones, sources, true)).toBe('Runs 4 Herbs for 5 min on Mains');
  });

  it('skips zones that no longer exist, and says nothing for none', () => {
    const gone = schedule({ zones: [{ zoneId: 99, durationSec: 60 }] });
    expect(runSummary(gone, zones, sources, true)).toBe('');
  });
});
