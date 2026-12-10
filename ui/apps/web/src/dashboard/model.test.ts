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
  formatClock,
  restrictedSource,
  statusSummary,
  zoneCaption,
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
const fault = (zoneOutput: number): Alert => ({
  id: 'f',
  kind: AlertKind.Error,
  code: 'OutputFault',
  message: 'Output fault',
  params: { zoneOutput },
  since: 0,
  dismissible: false,
});

describe('zoneState', () => {
  it('is idle when nothing involves the zone', () => {
    expect(zoneState(zone(1), [run(2)], [waiting(3)], []).kind).toBe(ZoneStateKind.Idle);
  });

  it('finds a running or a waiting zone by its stable id', () => {
    expect(zoneState(zone(1), [run(1)], [], [])).toMatchObject({ kind: ZoneStateKind.Running });
    expect(zoneState(zone(1), [], [waiting(1)], [])).toMatchObject({ kind: ZoneStateKind.Queued });
  });

  it('shows a fault for the zone on the faulted output only, and a fault wins', () => {
    expect(zoneState(zone(1), [], [], [fault(3)]).kind).toBe(ZoneStateKind.Fault);
    expect(zoneState(zone(1), [], [], [fault(4)]).kind).toBe(ZoneStateKind.Idle);
    expect(zoneState(zone(1), [run(1)], [], [fault(3)]).kind).toBe(ZoneStateKind.Fault);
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

  it('describes running, waiting and fault', () => {
    const z = zone(1);
    expect(zoneCaption(z, zoneState(z, [run(1)], [], []), sources, true)).toBe('Running, Recycled');
    expect(zoneCaption(z, zoneState(z, [], [waiting(1)], []), sources, true)).toBe(
      'Waiting, Mains',
    );
    expect(zoneCaption(z, { kind: ZoneStateKind.Fault }, sources, true)).toBe('Needs attention');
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
