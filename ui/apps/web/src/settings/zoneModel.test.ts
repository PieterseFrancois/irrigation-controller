// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  AllowedWater,
  MapShape,
  RepeatType,
  SourceSwitching,
  type Schedule,
  type SiteMap,
  type Source,
  type Zone,
} from '@irrigation/api';
import {
  allowedWaterHelp,
  allowedWaterOptions,
  nameProblem,
  removeZoneText,
  scheduleImpact,
} from './zoneModel';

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
const first = source(1, 'Mains');
const second = source(2, 'Recycled');

const zone: Zone = {
  id: 4,
  output: 4,
  name: 'Herb garden',
  allowedWater: AllowedWater.FirstSourceOnly,
  rev: 1,
};
const schedule = (id: number, zoneIds: number[]): Schedule => ({
  id,
  name: `S${id}`,
  startTime: '05:30',
  repeat: { type: RepeatType.Weekly, days: [true, true, true, true, true, true, true] },
  sourceId: 1,
  zones: zoneIds.map((zoneId) => ({ zoneId, durationSec: 600 })),
  zonesAtOnce: 1,
  rev: 1,
});
const map = (zoneIds: number[]): SiteMap => ({
  present: true,
  rev: 1,
  layout: {
    aspect: 1,
    zones: zoneIds.map((zoneId) => ({
      zoneId,
      shape: MapShape.Box,
      points: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
      ],
    })),
  },
});

describe('nameProblem', () => {
  it('is undefined for a good name, and says why otherwise', () => {
    expect(nameProblem('Herb garden', 24)).toBeUndefined();
    expect(nameProblem('   ', 24)).toBe('Give it a name.');
    expect(nameProblem('x'.repeat(25), 24)).toBe('Use at most 24 characters.');
    expect(nameProblem('Rose; bed', 24)).toContain('letters, numbers');
  });
});

describe('allowed water text', () => {
  it("uses the user's own source names", () => {
    expect(allowedWaterOptions(first, second).map((o) => o.label)).toEqual([
      'Either',
      'Mains only',
      'Recycled only',
    ]);
    expect(allowedWaterOptions(first, source(2, 'Grey water'))[2]?.label).toBe('Grey water only');
  });

  it('explains each choice', () => {
    expect(allowedWaterHelp(AllowedWater.Either, first, second)).toBe(
      'This zone can use Mains or Recycled, whichever the schedule picks.',
    );
    expect(allowedWaterHelp(AllowedWater.FirstSourceOnly, first, second)).toBe(
      'This zone can only use Mains.',
    );
    expect(allowedWaterHelp(AllowedWater.SecondSourceOnly, first, second)).toBe(
      'This zone can only use Recycled.',
    );
  });
});

describe('scheduleImpact', () => {
  it('counts the schedules a zone is in and those it is the only zone of', () => {
    const schedules = [schedule(1, [4, 5]), schedule(2, [4]), schedule(3, [5])];
    expect(scheduleImpact(zone, schedules)).toEqual({ inSchedules: 2, leftEmpty: 1 });
  });
});

describe('removeZoneText', () => {
  it('says only that the output is freed when the zone is nowhere else', () => {
    expect(removeZoneText(zone, [], undefined)).toBe('Output 4 becomes free to use again.');
  });

  it('says which schedules and the map it leaves, and what happens to an empty schedule', () => {
    const schedules = [schedule(1, [4, 5]), schedule(2, [4])];
    expect(removeZoneText(zone, schedules, map([4, 5]))).toBe(
      'Output 4 becomes free to use again. The zone is taken out of 2 schedules and off the map. A schedule left with no zones is switched off.',
    );
  });

  it('uses the singular for one schedule, and leaves the map out when it is not on it', () => {
    expect(removeZoneText(zone, [schedule(1, [4, 5])], map([5]))).toBe(
      'Output 4 becomes free to use again. The zone is taken out of 1 schedule.',
    );
  });
});
