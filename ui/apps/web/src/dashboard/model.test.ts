// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  AlertKind,
  AllowedWater,
  QueueOrigin,
  SourceSwitching,
  type Alert,
  type QueueItem,
  type RunningItem,
  type Source,
  type Zone,
} from '@irrigation/api';
import {
  ZoneStateKind,
  allowedWaterLabel,
  controllerFault,
  formatClock,
  durationFigure,
  formatDuration,
  restrictedSource,
  stopAllSummary,
  runProgress,
  splitClock,
  statusSummary,
  zoneCaption,
  zoneSourceMark,
  zoneState,
} from './model';

const zone = (id: number, allowedWater = AllowedWater.Either): Zone => ({
  id,
  output: id + 2,
  name: `Zone ${id}`,
  allowedWater,
  rev: 1,
});

const source = (id: 1 | 2, name: string): Source => ({
  id,
  name,
  icon: 'Droplet',
  colour: '#fff',
  switching: SourceSwitching.Automatic,
  output: id,
  flowMeter: false,
  rev: 1,
});

const sources = new Map([
  [1, source(1, 'Mains')],
  [2, source(2, 'Recycled')],
]);

const run = (zoneId: number): RunningItem => ({
  zoneId,
  sourceId: 2,
  startedAt: 0,
  plannedSec: 60,
});
const waiting = (zoneId: number): QueueItem => ({
  id: 1,
  zoneId,
  sourceId: 1,
  durationSec: 60,
  origin: QueueOrigin.Manual,
});
const fault = (code = 'OutputFault'): Alert => ({
  id: 'f',
  kind: AlertKind.Error,
  code,
  message: 'Output fault',
  since: 0,
  dismissible: false,
});

describe('zoneState', () => {
  it('is idle when nothing involves the zone', () => {
    expect(zoneState(zone(1), [run(2)], [waiting(3)]).kind).toBe(ZoneStateKind.Idle);
  });

  it('finds a running or a waiting zone by its stable id', () => {
    expect(zoneState(zone(1), [run(1)], [])).toMatchObject({ kind: ZoneStateKind.Running });
    expect(zoneState(zone(1), [], [waiting(1)])).toMatchObject({ kind: ZoneStateKind.Queued });
  });
});

describe('zoneCaption', () => {
  const idle = { kind: ZoneStateKind.Idle } as const;

  it("uses the user's own source names", () => {
    expect(zoneCaption(zone(1, AllowedWater.FirstSourceOnly), idle, sources, true)).toBe(
      'Mains only',
    );
    expect(zoneCaption(zone(1, AllowedWater.SecondSourceOnly), idle, sources, true)).toBe(
      'Recycled only',
    );
    expect(zoneCaption(zone(1), idle, sources, true)).toBe('Either source');
  });

  it('says only Ready with one source', () => {
    expect(zoneCaption(zone(1), idle, sources, false)).toBe('Ready');
  });

  it('describes running and waiting', () => {
    const z = zone(1);
    expect(zoneCaption(z, zoneState(z, [run(1)], []), sources, true)).toBe('Running, Recycled');
    expect(zoneCaption(z, zoneState(z, [], [waiting(1)]), sources, true)).toBe(
      'Waiting, 1 min, Mains',
    );
    expect(zoneCaption(z, zoneState(z, [], [waiting(1)]), sources, false)).toBe('Waiting, 1 min');
  });
});

describe('restrictedSource', () => {
  it('is the tied source, or none when either may be used', () => {
    expect(restrictedSource(zone(1, AllowedWater.SecondSourceOnly), sources)?.name).toBe(
      'Recycled',
    );
    expect(restrictedSource(zone(1), sources)).toBeUndefined();
  });
});

describe('statusSummary', () => {
  it.each([
    [0, 0, 'Nothing running'],
    [2, 1, '2 running, 1 waiting'],
    [1, 0, '1 running'],
    [0, 3, '3 waiting'],
  ])('%i running, %i waiting', (r, w, text) => {
    expect(statusSummary(r, w)).toBe(text);
  });
});

describe('formatClock', () => {
  it.each([
    [750, '12:30'],
    [245, '4:05'],
    [59, '0:59'],
    [3600, '60:00'],
    [0, '0:00'],
    [-5, '0:00'],
    [61.9, '1:01'],
  ])('%d seconds reads %s', (sec, text) => {
    expect(formatClock(sec)).toBe(text);
  });
});

describe('zoneCaption with a last start', () => {
  const idle = { kind: ZoneStateKind.Idle } as const;
  const last = { durationSec: 1200, sourceId: 2 as const };

  it('shows the time and the water it last used', () => {
    expect(zoneCaption(zone(1), idle, sources, true, last)).toBe('20 min, Recycled');
  });

  it('shows "only" for a zone tied to one source, whatever it last used', () => {
    expect(zoneCaption(zone(1, AllowedWater.FirstSourceOnly), idle, sources, true, last)).toBe(
      '20 min, Mains only',
    );
  });

  it('shows only the time with one source', () => {
    expect(zoneCaption(zone(1), idle, sources, false, last)).toBe('20 min');
  });

  it('falls back to the allowed water for a zone that never ran', () => {
    expect(zoneCaption(zone(1), idle, sources, true, undefined)).toBe('Either source');
  });

  it('drops the water when the source it used no longer exists', () => {
    expect(zoneCaption(zone(1), idle, new Map(), true, last)).toBe('20 min');
  });
});

describe('zoneSourceMark', () => {
  const last = { durationSec: 600, sourceId: 2 as const };

  it('is the tied source, else the last used, else none', () => {
    expect(zoneSourceMark(zone(1, AllowedWater.FirstSourceOnly), sources, true, last)?.id).toBe(1);
    expect(zoneSourceMark(zone(1), sources, true, last)?.id).toBe(2);
    expect(zoneSourceMark(zone(1), sources, true)).toBeUndefined();
  });

  it('is nothing with one source', () => {
    expect(zoneSourceMark(zone(1), sources, false, last)).toBeUndefined();
  });
});

describe('formatDuration', () => {
  it.each([
    [1200, '20 min'],
    [60, '1 min'],
    [45, '45 s'],
    [400, '6 min 40 s'],
    [0, '0 s'],
    [3600, '60 min'],
  ])('%d seconds reads %s', (sec, text) => {
    expect(formatDuration(sec)).toBe(text);
  });
});

describe('allowedWaterLabel', () => {
  it("names the water in the user's words, and is nothing with one source", () => {
    expect(allowedWaterLabel(zone(1, AllowedWater.FirstSourceOnly), sources, true)).toBe(
      'Mains only',
    );
    expect(allowedWaterLabel(zone(1, AllowedWater.SecondSourceOnly), sources, true)).toBe(
      'Recycled only',
    );
    expect(allowedWaterLabel(zone(1), sources, true)).toBe('Either source');
    expect(allowedWaterLabel(zone(1), sources, false)).toBeUndefined();
  });
});

describe('splitClock', () => {
  it.each([
    [750, 12, 30],
    [59, 0, 59],
    [3600, 60, 0],
    [-4, 0, 0],
    [61.8, 1, 1],
  ])('%d seconds is %d min %d sec', (total, min, sec) => {
    expect(splitClock(total)).toEqual({ min, sec });
  });
});

describe('runProgress', () => {
  const item = { zoneId: 1, sourceId: 1 as const, startedAt: 1000, plannedSec: 600 };

  it('runs from 0 to 1 and stays within them', () => {
    expect(runProgress(item, 1000)).toBe(0);
    expect(runProgress(item, 1150)).toBe(0.25);
    expect(runProgress(item, 1600)).toBe(1);
    expect(runProgress(item, 5000)).toBe(1);
    expect(runProgress(item, 500)).toBe(0);
  });

  it('is complete for a run with no length', () => {
    expect(runProgress({ ...item, plannedSec: 0 }, 1000)).toBe(1);
  });
});

describe('controllerFault', () => {
  it('finds an output fault, including one that has latched', () => {
    expect(controllerFault([fault()])?.code).toBe('OutputFault');
    expect(controllerFault([fault('OutputFaultLatched')])?.code).toBe('OutputFaultLatched');
  });

  it('is nothing for other alerts', () => {
    expect(controllerFault([])).toBeUndefined();
    expect(controllerFault([fault('ClockNotValid')])).toBeUndefined();
  });
});

describe('durationFigure', () => {
  it.each([
    [900, '15', 'min'],
    [60, '1', 'min'],
    [400, '6:40', 'min'],
    [3600, '60', 'min'],
    [45, '45', 'sec'],
    [0, '0', 'sec'],
  ])('%d seconds is %s %s', (sec, value, unit) => {
    expect(durationFigure(sec)).toEqual({ value, unit });
  });
});

describe('stopAllSummary', () => {
  it.each([
    [2, 1, 'This stops 2 zones running and clears 1 zone waiting.'],
    [1, 0, 'This stops 1 zone running.'],
    [0, 3, 'This clears 3 zones waiting.'],
    [0, 0, 'Nothing is running or waiting right now.'],
  ])('%d running, %d waiting', (r, w, text) => {
    expect(stopAllSummary(r, w)).toBe(text);
  });
});
