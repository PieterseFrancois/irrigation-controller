// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { AllowedWater, RepeatType, type Schedule, type Zone } from '@irrigation/api';
import {
  DEFAULT_ZONE_SEC,
  blockedZones,
  clampAtOnce,
  moveZone,
  newDraft,
  removeZone,
  sameDraft,
  setAtOnce,
  setDuration,
  setEnabled,
  setOnceDate,
  setPausedUntil,
  setRepeatType,
  setSeason,
  setSource,
  setZones,
  toDraft,
  toggleDay,
  withBypass,
  zoneAllowedOn,
} from './scheduleDraft';

const zone = (id: number, allowedWater = AllowedWater.Either): Zone => ({
  id,
  output: id,
  name: `Zone ${id}`,
  allowedWater,
  rev: 1,
});
const zones = new Map<number, Zone>([
  [1, zone(1)],
  [2, zone(2)],
  [3, zone(3, AllowedWater.FirstSourceOnly)],
  [4, zone(4, AllowedWater.SecondSourceOnly)],
]);

describe('a new schedule', () => {
  it('starts with nothing chosen but a time and the first source', () => {
    const d = newDraft();
    expect(d).toMatchObject({
      name: 'Untitled schedule',
      startTime: '06:00',
      sourceId: 1,
      zones: [],
      zonesAtOnce: 1,
    });
    expect(d.repeat).toEqual({
      type: RepeatType.Weekly,
      days: [false, false, false, false, false, false, false],
    });
  });

  it('is a draft of an existing schedule, without what the controller owns', () => {
    const s: Schedule = {
      id: 7,
      rev: 3,
      name: 'Lawns',
      startTime: '05:00',
      repeat: { type: RepeatType.Weekly, days: [true, false, false, false, false, false, false] },
      sourceId: 2,
      zones: [{ zoneId: 1, durationSec: 600 }],
      zonesAtOnce: 1,
      pausedUntil: '2027-01-05',
      nextRunAt: 123,
      warnings: [],
    };
    const d = toDraft(s);
    expect(d).not.toHaveProperty('id');
    expect(d).not.toHaveProperty('nextRunAt');
    expect(d.pausedUntil).toBe('2027-01-05');
    // A copy, so editing it does not change the schedule.
    d.zones[0]!.durationSec = 1;
    expect(s.zones[0]!.durationSec).toBe(600);
    expect(sameDraft(toDraft(s), toDraft(s))).toBe(true);
  });
});

describe('when it runs', () => {
  it('switches between repeating and once, starting once on today', () => {
    const once = setRepeatType(newDraft(), RepeatType.Once, '2026-12-08');
    expect(once.repeat).toEqual({ type: RepeatType.Once, date: '2026-12-08', bypass: false });
    expect(setRepeatType(once, RepeatType.Once, '2026-12-09')).toBe(once);
    const back = setRepeatType(once, RepeatType.Weekly, '2026-12-08');
    expect(back.repeat).toEqual({ type: RepeatType.Weekly, days: new Array(7).fill(false) });
  });

  it('switches days on and off, and only for a repeating schedule', () => {
    const d = toggleDay(toggleDay(newDraft(), 0), 4);
    expect(d.repeat).toMatchObject({ days: [true, false, false, false, true, false, false] });
    expect(toggleDay(d, 0).repeat).toMatchObject({
      days: [false, false, false, false, true, false, false],
    });
    const once = setRepeatType(newDraft(), RepeatType.Once, '2026-12-08');
    expect(toggleDay(once, 0)).toBe(once);
  });

  it('chooses the date of a one-time schedule', () => {
    const once = setRepeatType(newDraft(), RepeatType.Once, '2026-12-08');
    expect(setOnceDate(once, '2026-12-12').repeat).toMatchObject({ date: '2026-12-12' });
    expect(setOnceDate(newDraft(), '2026-12-12')).toEqual(newDraft());
  });
});

describe('the water and the zones', () => {
  it('knows which zones cannot use the source', () => {
    expect(zoneAllowedOn(zone(3, AllowedWater.FirstSourceOnly), 2)).toBe(false);
    expect(zoneAllowedOn(zone(3, AllowedWater.FirstSourceOnly), 1)).toBe(true);
    const d = setZones(newDraft(), [1, 3, 4], () => undefined, zones);
    expect(blockedZones(d, zones).map((z) => z.id)).toEqual([4]);
    expect(blockedZones(setSource(d, 2, zones), zones).map((z) => z.id)).toEqual([3]);
  });

  it('adds zones on the end with their usual time, and keeps the ones already there', () => {
    const first = setZones(newDraft(), [1, 2], (id) => (id === 1 ? 1200 : undefined), zones);
    expect(first.zones).toEqual([
      { zoneId: 1, durationSec: 1200 },
      { zoneId: 2, durationSec: DEFAULT_ZONE_SEC },
    ]);
    const edited = setDuration(first, 2, 300);
    const more = setZones(edited, [2, 1, 3], () => 900, zones);
    // 1 and 2 keep their order and their times, 3 comes last.
    expect(more.zones).toEqual([
      { zoneId: 1, durationSec: 1200 },
      { zoneId: 2, durationSec: 300 },
      { zoneId: 3, durationSec: 900 },
    ]);
    expect(setZones(more, [3], () => 1, zones).zones).toEqual([{ zoneId: 3, durationSec: 900 }]);
  });

  it('removes a zone, moves one, and changes a time', () => {
    const d = setZones(newDraft(), [1, 2, 3], () => 600, zones);
    expect(removeZone(d, 2, zones).zones.map((z) => z.zoneId)).toEqual([1, 3]);
    expect(moveZone(d, 2, 0).zones.map((z) => z.zoneId)).toEqual([3, 1, 2]);
    expect(moveZone(d, 0, 0)).toBe(d);
    expect(moveZone(d, 0, 9)).toBe(d);
    expect(setDuration(d, 3, 90).zones[2]?.durationSec).toBe(90);
  });

  it('turns the bypass on for a one-time run that needs it, and never for a repeating one', () => {
    const once = setRepeatType(newDraft(), RepeatType.Once, '2026-12-08');
    const needs = setSource(
      setZones(once, [1, 3], () => 600, zones),
      2,
      zones,
    );
    expect(needs.repeat).toMatchObject({ bypass: true });
    expect(setSource(needs, 1, zones).repeat).toMatchObject({ bypass: false });
    const repeating = setSource(
      setZones(newDraft(), [1, 3], () => 600, zones),
      2,
      zones,
    );
    expect(withBypass(repeating, zones)).toBe(repeating);
    expect(repeating.repeat.type).toBe(RepeatType.Weekly);
  });

  it('turns the bypass off when the zone that needed it is taken out', () => {
    const once = setRepeatType(newDraft(), RepeatType.Once, '2026-12-08');
    const needs = setSource(
      setZones(once, [1, 3], () => 600, zones),
      2,
      zones,
    );
    expect(removeZone(needs, 3, zones).repeat).toMatchObject({ bypass: false });
  });
});

describe('zones at once', () => {
  it('stays between one and the most the controller allows', () => {
    const d = setZones(newDraft(), [1, 2, 3], () => 600, zones);
    expect(setAtOnce(d, 2, 3).zonesAtOnce).toBe(2);
    expect(setAtOnce(d, 9, 3).zonesAtOnce).toBe(3);
    expect(setAtOnce(d, 0, 3).zonesAtOnce).toBe(1);
  });

  it('comes down when zones are taken out', () => {
    const d = setAtOnce(
      setZones(newDraft(), [1, 2, 3], () => 600, zones),
      3,
      3,
    );
    expect(removeZone(d, 3, zones).zonesAtOnce).toBe(3);
    expect(clampAtOnce(removeZone(d, 3, zones), 2).zonesAtOnce).toBe(2);
    expect(setZones(d, [1], () => 600, zones).zonesAtOnce).toBe(1);
  });
});

describe('the options', () => {
  it('sets and clears a season', () => {
    const season = { start: { month: 10, day: 1 }, end: { month: 3, day: 31 } };
    const d = setSeason(newDraft(), season);
    expect(d.season).toEqual(season);
    expect(setSeason(d, undefined)).not.toHaveProperty('season');
  });

  it('sets and clears a pause', () => {
    const d = setPausedUntil(newDraft(), '2027-01-05');
    expect(d.pausedUntil).toBe('2027-01-05');
    expect(setPausedUntil(d, undefined)).not.toHaveProperty('pausedUntil');
  });

  it('switches on and off', () => {
    expect(setEnabled(newDraft(), false).enabled).toBe(false);
    expect(setEnabled(setEnabled(newDraft(), false), true).enabled).toBe(true);
  });
});
