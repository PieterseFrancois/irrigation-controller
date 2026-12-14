// SPDX-License-Identifier: MIT
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MockController } from './MockController';
import type { ControllerEvent } from '../adapter';
import {
  AlertKind,
  AllowedWater,
  ClockSource,
  ErrorCode,
  NameInvalidReason,
  OutputUse,
  RepeatType,
  RunResult,
  ScheduleWarning,
  SourceState,
  SourceSwitching,
  type ScheduleDraft,
} from '../types';

/*
 * The seeded mock has sources 1 (Mains, output 1) and 2 (Recycled, output 2), eight zones with ids
 * 1 to 8 on outputs 3 to 10, and a Monday, Wednesday, Friday schedule for zones 1 and 2.
 * Zones 3 (Veg beds) and 4 (Herbs) may only use the first source. At most two zones run at once,
 * and only one source at a time.
 */
const START = 1_800_000_000; // a Friday, 08:00 UTC

let now: number;
let mock: MockController;

beforeEach(() => {
  now = START;
  mock = new MockController({ now: () => now });
});

const advance = (seconds: number): void => {
  now += seconds;
  mock.tick();
};

const draft = (overrides: Partial<ScheduleDraft> = {}): ScheduleDraft => ({
  name: 'Evening beds',
  startTime: '18:00',
  repeat: { type: RepeatType.Weekly, days: [true, true, true, true, true, true, true] },
  sourceId: 1,
  zones: [{ zoneId: 3, durationSec: 600 }],
  zonesAtOnce: 1,
  ...overrides,
});

describe('names', () => {
  it('trims and collapses spaces, and keeps everything else', async () => {
    const zone = await mock.createZone({
      output: 12,
      name: '  Rose   garden  ',
      allowedWater: AllowedWater.Either,
    });
    expect(zone.name).toBe('Rose garden');
  });

  it.each([
    ['', NameInvalidReason.Empty],
    ['   ', NameInvalidReason.Empty],
    ['A'.repeat(25), NameInvalidReason.TooLong],
    ['Bad<name>', NameInvalidReason.InvalidCharacter],
  ])('rejects %j', async (name, reason) => {
    await expect(
      mock.createZone({ output: 12, name, allowedWater: AllowedWater.Either }),
    ).rejects.toMatchObject({ status: 400, code: ErrorCode.NameInvalid, field: 'name', reason });
  });

  it('accepts accented letters and the allowed punctuation', async () => {
    const zone = await mock.createZone({
      output: 12,
      name: "Café & Herb's (back)",
      allowedWater: AllowedWater.Either,
    });
    expect(zone.name).toBe("Café & Herb's (back)");
  });
});

describe('zones and outputs', () => {
  it('refuses an output that a zone or a source already uses', async () => {
    const taken = { status: 409, code: ErrorCode.OutputNotFree };
    await expect(
      mock.createZone({ output: 3, name: 'X', allowedWater: AllowedWater.Either }),
    ).rejects.toMatchObject(taken);
    await expect(
      mock.createZone({ output: 1, name: 'X', allowedWater: AllowedWater.Either }),
    ).rejects.toMatchObject(taken);
  });

  it('reports what uses each output', async () => {
    const outputs = await mock.outputs();
    expect(outputs).toHaveLength(17);
    expect(outputs[0]).toMatchObject({ output: 1, use: OutputUse.Source, refId: 1 });
    expect(outputs[2]).toMatchObject({ output: 3, use: OutputUse.Zone, refId: 1 });
    expect(outputs[16]).toMatchObject({ output: 17, use: OutputUse.Free });
  });

  it('never reuses a zone id when an output is reused', async () => {
    await mock.deleteZone(8);
    const created = await mock.createZone({
      output: 10,
      name: 'New zone',
      allowedWater: AllowedWater.Either,
    });
    expect(created.output).toBe(10);
    expect(created.id).toBe(9);
  });

  it('refuses to delete a zone that is running', async () => {
    await mock.startZone(1, { durationSec: 60, sourceId: 1 });
    await expect(mock.deleteZone(1)).rejects.toMatchObject({
      code: ErrorCode.ZoneAlreadyRunning,
    });
  });

  it('removes a deleted zone from schedules and flags an empty schedule', async () => {
    await mock.deleteZone(1);
    await mock.deleteZone(2);
    const [schedule] = await mock.schedules();
    expect(schedule?.zones).toEqual([]);
    expect(schedule?.warnings).toContain(ScheduleWarning.NoZones);
  });

  it('rejects a change made against an old revision', async () => {
    await mock.updateZone(1, { name: 'Lawn' });
    await expect(mock.updateZone(1, { name: 'Other' }, 1)).rejects.toMatchObject({ status: 412 });
  });
});

describe('starting zones', () => {
  it('starts a zone and reports it running', async () => {
    expect(await mock.startZone(1, { durationSec: 60, sourceId: 1 })).toEqual({
      outcome: 'Started',
    });
    expect(await mock.running()).toEqual([
      { zoneId: 1, sourceId: 1, startedAt: START, plannedSec: 60 },
    ]);
    expect(await mock.sourceStatus()).toEqual([
      { id: 1, state: SourceState.Open },
      { id: 2, state: SourceState.Closed },
    ]);
  });

  it('queues a zone that needs the other source, then starts it when the first run ends', async () => {
    await mock.startZone(1, { durationSec: 60, sourceId: 1 });
    expect(await mock.startZone(2, { durationSec: 30, sourceId: 2 })).toMatchObject({
      outcome: 'Queued',
    });
    expect(await mock.queue()).toHaveLength(1);

    advance(60);
    expect(await mock.queue()).toEqual([]);
    expect(await mock.running()).toMatchObject([{ zoneId: 2, sourceId: 2 }]);
    const { runs } = await mock.runs();
    expect(runs[0]).toMatchObject({ zoneId: 1, result: RunResult.Completed, actualSec: 60 });
  });

  it('queues beyond the zones at once limit', async () => {
    await mock.startZone(1, { durationSec: 60, sourceId: 1 });
    await mock.startZone(2, { durationSec: 60, sourceId: 1 });
    expect(await mock.startZone(5, { durationSec: 60, sourceId: 1 })).toMatchObject({
      outcome: 'Queued',
    });
  });

  it('rejects bad starts', async () => {
    await mock.startZone(1, { durationSec: 60, sourceId: 1 });
    await expect(mock.startZone(1, { durationSec: 60, sourceId: 1 })).rejects.toMatchObject({
      status: 409,
      code: ErrorCode.ZoneAlreadyRunning,
    });
    await expect(mock.startZone(2, { durationSec: 3601, sourceId: 1 })).rejects.toMatchObject({
      status: 422,
      code: ErrorCode.DurationTooLong,
      params: { maxSec: 3600 },
    });
    await expect(mock.startZone(2, { durationSec: 0, sourceId: 1 })).rejects.toMatchObject({
      status: 400,
    });
    await expect(mock.startZone(99, { durationSec: 60, sourceId: 1 })).rejects.toMatchObject({
      status: 404,
      code: ErrorCode.ZoneNotFound,
    });
  });

  it('stops a running zone and a waiting zone', async () => {
    await mock.startZone(1, { durationSec: 600, sourceId: 1 });
    await mock.startZone(2, { durationSec: 600, sourceId: 2 });
    advance(100);
    await mock.stopZone(2);
    expect(await mock.queue()).toEqual([]);
    await mock.stopZone(1);
    const { runs } = await mock.runs();
    expect(runs[0]).toMatchObject({ zoneId: 1, result: RunResult.Stopped, actualSec: 100 });
  });

  it('stops everything with StopAll and clears the queue', async () => {
    await mock.startZone(1, { durationSec: 600, sourceId: 1 });
    await mock.startZone(2, { durationSec: 600, sourceId: 2 });
    await mock.stopAll();
    expect(await mock.running()).toEqual([]);
    expect(await mock.queue()).toEqual([]);
    expect((await mock.runs()).runs[0]).toMatchObject({ result: RunResult.StopAll });
  });

  it('rejects a source that is not in use', async () => {
    await mock.updateSettings({ dualSource: false });
    await expect(mock.startZone(1, { durationSec: 60, sourceId: 2 })).rejects.toMatchObject({
      code: ErrorCode.SourceNotFound,
    });
  });
});

describe('bypass', () => {
  it('refuses water a zone is not allowed until a bypass is armed, and uses it up on one start', async () => {
    await expect(mock.startZone(3, { durationSec: 60, sourceId: 2 })).rejects.toMatchObject({
      status: 422,
      code: ErrorCode.ZoneSourceNotAllowed,
      params: { sourceName: 'Recycled' },
    });
    await expect(mock.armBypass(2, false)).rejects.toMatchObject({
      code: ErrorCode.ConfirmationRequired,
    });

    await mock.armBypass(2, true);
    expect(await mock.bypass()).toMatchObject({ armed: true, sourceId: 2 });
    expect(await mock.startZone(3, { durationSec: 60, sourceId: 2 })).toEqual({
      outcome: 'Started',
    });
    expect(await mock.bypass()).toEqual({ armed: false });
  });

  it('only covers the source it was armed for', async () => {
    await mock.armBypass(1, true);
    await expect(mock.startZone(3, { durationSec: 60, sourceId: 2 })).rejects.toMatchObject({
      code: ErrorCode.ZoneSourceNotAllowed,
    });
  });

  it('expires after the timeout', async () => {
    await mock.armBypass(2, true);
    advance(59);
    expect((await mock.bypass()).armed).toBe(true);
    advance(1);
    expect((await mock.bypass()).armed).toBe(false);
  });
});

describe('override', () => {
  it('needs confirmation, then lets both sources run at once until cleared', async () => {
    await expect(mock.startOverride(false)).rejects.toMatchObject({
      code: ErrorCode.ConfirmationRequired,
    });
    await mock.startOverride(true);
    await mock.startZone(1, { durationSec: 600, sourceId: 1 });
    expect(await mock.startZone(2, { durationSec: 600, sourceId: 2 })).toEqual({
      outcome: 'Started',
    });

    await mock.clearOverride();
    expect((await mock.override()).active).toBe(false);
    expect(await mock.running()).toHaveLength(2); // running zones keep running
  });

  it('is not available with one source or with one source at a time off', async () => {
    await mock.updateSettings({ oneSourceAtATime: false });
    await expect(mock.startOverride(true)).rejects.toMatchObject({
      status: 409,
      code: ErrorCode.OverrideNotAvailable,
    });
  });
});

describe('settings', () => {
  it('moves everything to the first source and frees the second output when dual source is turned off', async () => {
    await mock.updateSettings({ dualSource: false });
    const schedules = await mock.schedules();
    expect(schedules.every((s) => s.sourceId === 1)).toBe(true);
    expect((await mock.zones()).every((z) => z.allowedWater === AllowedWater.Either)).toBe(true);
    const second = await mock.source(2);
    expect(second.switching).toBe(SourceSwitching.Manual);
    expect(second.output).toBeUndefined();
    expect((await mock.outputs())[1]?.use).toBe(OutputUse.Free);
  });

  it('refuses to turn dual source off while the second source is running', async () => {
    await mock.startZone(1, { durationSec: 60, sourceId: 2 });
    await expect(mock.updateSettings({ dualSource: false })).rejects.toMatchObject({
      code: ErrorCode.SettingsConflict,
    });
  });

  it('accepts only the reminder times the settings offer', async () => {
    for (const minutes of [0, 5, 15, 30, 60] as const) {
      expect((await mock.updateSettings({ nextRunReminderMin: minutes })).nextRunReminderMin).toBe(
        minutes,
      );
    }
    await expect(
      mock.updateSettings({ nextRunReminderMin: 10 as unknown as 5 }),
    ).rejects.toMatchObject({ status: 400, field: 'nextRunReminderMin' });
    expect((await mock.settings()).nextRunReminderMin).toBe(60);
  });

  it('rejects an out of range zones at once value', async () => {
    await expect(mock.updateSettings({ maxZonesAtOnce: 0 })).rejects.toMatchObject({
      field: 'maxZonesAtOnce',
    });
  });
});

describe('sources', () => {
  it('moves a source to a free output', async () => {
    const source = await mock.updateSource(2, { output: 15 });
    expect(source.output).toBe(15);
    expect((await mock.outputs())[1]?.use).toBe(OutputUse.Free);
  });

  it('refuses an output that is taken, or any wiring change while it is in use', async () => {
    await expect(mock.updateSource(2, { output: 3 })).rejects.toMatchObject({
      code: ErrorCode.OutputNotFree,
    });
    await mock.startZone(1, { durationSec: 60, sourceId: 2 });
    await expect(mock.updateSource(2, { output: 15 })).rejects.toMatchObject({
      status: 409,
      code: ErrorCode.SourceConflict,
    });
    await expect(mock.updateSource(2, { switching: SourceSwitching.Manual })).rejects.toMatchObject(
      { code: ErrorCode.SourceConflict },
    );
  });

  it('lets a name change while the source is in use', async () => {
    await mock.startZone(1, { durationSec: 60, sourceId: 2 });
    expect((await mock.updateSource(2, { name: 'Grey water' })).name).toBe('Grey water');
  });
});

describe('schedules', () => {
  it('computes the next run for a weekly schedule, on the controllers own clock', async () => {
    await mock.setTimeZone({ name: 'Etc/UTC', posix: 'UTC0' });
    const [schedule] = await mock.schedules();
    const next = new Date((schedule?.nextRunAt ?? 0) * 1000);
    expect(next.getTime() / 1000).toBeGreaterThan(START);
    expect([1, 3, 5]).toContain(next.getUTCDay());
    expect(`${next.getUTCHours()}:${next.getUTCMinutes()}`).toBe('5:30');
    expect(schedule?.estimatedEndAt).toBe((schedule?.nextRunAt ?? 0) + 1800);
  });

  it('runs a schedule at its local time, so a zone two hours ahead starts two hours earlier in UTC', async () => {
    await mock.setTimeZone({ name: 'Etc/UTC', posix: 'UTC0' });
    const inUtc = (await mock.schedule(1)).nextRunAt ?? 0;
    await mock.setTimeZone({ name: 'Africa/Johannesburg', posix: 'SAST-2' });
    const inSouthAfrica = (await mock.schedule(1)).nextRunAt ?? 0;
    // 05:30 local in South Africa is 03:30 UTC, on the same day or the one before.
    const next = new Date(inSouthAfrica * 1000);
    expect(`${next.getUTCHours()}:${next.getUTCMinutes()}`).toBe('3:30');
    expect(inSouthAfrica).toBeLessThan(inUtc + 86400);
  });

  it('skips the coming run and moves to the next one', async () => {
    const before = (await mock.schedule(1)).nextRunAt ?? 0;
    const { skippedDate } = await mock.skipNext(1);
    const after = (await mock.schedule(1)).nextRunAt ?? 0;
    expect(after).toBeGreaterThan(before);
    expect(new Date(before * 1000).toISOString().slice(0, 10)).toBe(skippedDate);
  });

  it('does not run before a pause ends', async () => {
    const paused = await mock.updateSchedule(1, {
      ...draft({ zones: [{ zoneId: 1, durationSec: 900 }] }),
      name: 'Morning lawns',
      pausedUntil: '2027-03-01',
    });
    expect(new Date((paused.nextRunAt ?? 0) * 1000).toISOString() >= '2027-03-01').toBe(true);
  });

  it('only runs inside its season', async () => {
    const seasonal = await mock.createSchedule(
      draft({ season: { start: { month: 6, day: 1 }, end: { month: 8, day: 31 } } }),
    );
    expect(new Date((seasonal.nextRunAt ?? 0) * 1000).getUTCMonth() + 1).toBe(6);
  });

  it('validates a draft without saving it', async () => {
    const result = await mock.validateSchedule(
      draft({ repeat: { type: RepeatType.Weekly, days: new Array(7).fill(false) } }),
    );
    expect(result.errors).toMatchObject([{ code: ErrorCode.ScheduleInvalid, field: 'repeat' }]);
    expect(await mock.schedules()).toHaveLength(1);
  });

  it('rejects an invalid draft on create', async () => {
    await expect(mock.createSchedule(draft({ startTime: '25:00' }))).rejects.toMatchObject({
      status: 422,
      field: 'startTime',
    });
    await expect(mock.createSchedule(draft({ name: 'Bad<name>' }))).rejects.toMatchObject({
      status: 400,
      code: ErrorCode.NameInvalid,
    });
  });

  it('warns about overlap, a zone that cannot use the source, and running past midnight', async () => {
    const overlapping = await mock.createSchedule(
      draft({
        startTime: '05:45',
        zones: [{ zoneId: 3, durationSec: 600 }],
        sourceId: 2,
        repeat: { type: RepeatType.Weekly, days: [true, true, true, true, true, true, true] },
      }),
    );
    expect(overlapping.warnings).toContain(ScheduleWarning.OverlapsOtherSchedule);
    expect(overlapping.warnings).toContain(ScheduleWarning.ZoneNotAllowedOnSource);

    const late = await mock.createSchedule(
      draft({ startTime: '23:30', zones: [{ zoneId: 1, durationSec: 3600 }] }),
    );
    expect(late.warnings).toContain(ScheduleWarning.EndsAfterMidnight);
  });

  it('reports the schedule that runs next', async () => {
    expect((await mock.nextSchedule())?.id).toBe(1);
  });
});

describe('run history', () => {
  async function addRuns(count: number): Promise<void> {
    for (let i = 0; i < count; i++) {
      await mock.startZone(1, { durationSec: 10, sourceId: 1 });
      advance(10);
    }
  }

  it('pages forward from a cursor for collectors', async () => {
    await addRuns(3); // 4 seeded runs plus 3
    const first = await mock.runs({ since: 0, limit: 5 });
    expect(first.runs.map((r) => r.id)).toEqual([1, 2, 3, 4, 5]);
    expect(first.next).toBe(5);
    expect(first.latest).toBe(7);

    const rest = await mock.runs({ since: first.next ?? 0, limit: 5 });
    expect(rest.runs.map((r) => r.id)).toEqual([6, 7]);
    expect(rest.next).toBeNull();
  });

  it('pages backward newest first for the History screen', async () => {
    await addRuns(3);
    const page = await mock.runs({ limit: 3 });
    expect(page.runs.map((r) => r.id)).toEqual([7, 6, 5]);
    const older = await mock.runs({ before: 5, limit: 10 });
    expect(older.runs.map((r) => r.id)).toEqual([4, 3, 2, 1]);
    expect(older.next).toBeNull();
  });

  it('filters by zone and by result', async () => {
    await addRuns(2);
    expect((await mock.runs({ zoneId: 1 })).runs.every((r) => r.zoneId === 1)).toBe(true);
    expect((await mock.runs({ result: RunResult.Stopped })).runs).toHaveLength(1);
    expect((await mock.runs({ problems: true })).runs).toHaveLength(0);
  });

  it('keeps the zone name and output on a run after the zone is renamed or removed', async () => {
    await mock.startZone(5, { durationSec: 10, sourceId: 1 });
    advance(10);
    await mock.updateZone(5, { name: 'Renamed' });
    await mock.deleteZone(5);
    const { runs } = await mock.runs({ zoneId: 5 });
    expect(runs[0]).toMatchObject({ zoneName: 'Hedge', zoneOutput: 7 });
  });

  it('answers 404 for a run that does not exist', async () => {
    await expect(mock.run(999)).rejects.toMatchObject({ status: 404 });
  });
});

describe('events', () => {
  it('says hello, then reports changes until unsubscribed', async () => {
    const seen: ControllerEvent[] = [];
    const unsubscribe = mock.events((e) => seen.push(e));
    expect(seen).toEqual([{ type: 'hello', now: START }]);

    await mock.startZone(1, { durationSec: 5, sourceId: 1 });
    expect(seen.map((e) => e.type)).toEqual(['hello', 'running', 'sourceStatus']);

    advance(5);
    expect(seen.map((e) => e.type)).toContain('run');

    unsubscribe();
    const count = seen.length;
    await mock.startZone(2, { durationSec: 5, sourceId: 1 });
    expect(seen).toHaveLength(count);
  });

  it('sends a heartbeat every ten seconds', () => {
    const seen: ControllerEvent[] = [];
    mock.events((e) => seen.push(e));
    for (let i = 0; i < 20; i++) advance(1);
    expect(seen.filter((e) => e.type === 'heartbeat')).toHaveLength(2);
  });
});

describe('valve supply', () => {
  const tight = (maxValvesEnergised: number) =>
    new MockController({ now: () => now, limits: { maxValvesEnergised } });

  it('queues a start that would put too many valves open, counting source valves', async () => {
    const small = tight(3);
    await small.startOverride(true);
    await small.startZone(1, { durationSec: 600, sourceId: 1 }); // zone + source 1 valve = 2
    // A zone on the other source would add a zone and a second source valve: 4 valves.
    expect(await small.startZone(2, { durationSec: 600, sourceId: 2 })).toMatchObject({
      outcome: 'Queued',
    });
    // On the same source it adds only the zone: 3 valves.
    expect(await small.startZone(5, { durationSec: 600, sourceId: 1 })).toEqual({
      outcome: 'Started',
    });
  });

  it('refuses a zones at once setting the supply cannot hold', async () => {
    const small = tight(3); // one source valve leaves room for two zones
    await expect(small.updateSettings({ maxZonesAtOnce: 3 })).rejects.toMatchObject({
      status: 422,
      code: ErrorCode.InvalidValue,
      field: 'maxZonesAtOnce',
    });
    await expect(small.updateSettings({ maxZonesAtOnce: 2 })).resolves.toMatchObject({
      maxZonesAtOnce: 2,
    });
  });

  it('refuses a start that could never run, where the supply cannot hold a zone and its source valve', async () => {
    await expect(tight(1).startZone(1, { durationSec: 60, sourceId: 1 })).rejects.toMatchObject({
      status: 422,
      code: ErrorCode.TooManyValves,
    });
  });

  it('queues a start when the source has its own limit and it is reached, until the limit is removed', async () => {
    await mock.updateSource(1, { maxZonesAtOnce: 1 });
    await mock.startZone(1, { durationSec: 600, sourceId: 1 });
    expect(await mock.startZone(2, { durationSec: 600, sourceId: 1 })).toMatchObject({
      outcome: 'Queued',
    });
    await mock.updateSource(1, { maxZonesAtOnce: null });
    expect((await mock.source(1)).maxZonesAtOnce).toBeUndefined();
    expect(await mock.startZone(5, { durationSec: 600, sourceId: 1 })).toEqual({
      outcome: 'Started',
    });
  });

  it('rejects a per-source limit that is not a whole number of at least 1', async () => {
    await expect(mock.updateSource(1, { maxZonesAtOnce: 0 })).rejects.toMatchObject({
      field: 'maxZonesAtOnce',
    });
  });
});

describe('setting the clock by hand', () => {
  it('is refused while network time keeps the clock', async () => {
    expect((await mock.clock()).source).toBe('Network');
    await expect(mock.setClock(START + 3600)).rejects.toMatchObject({
      status: 409,
      code: ErrorCode.ClockManagedByNetwork,
    });
  });

  it('sets the clock when there is no network time, and keeps counting from it', async () => {
    mock.setClockSource(ClockSource.NotSet);
    expect((await mock.clock()).clockValid).toBe(false);
    const seen: string[] = [];
    mock.events((e) => {
      if (e.type === 'config') seen.push(e.resource);
    });
    const info = await mock.setClock(START + 7200);
    expect(info).toMatchObject({ clockValid: true, source: 'Manual', now: START + 7200 });
    expect((await mock.clock()).now).toBe(START + 7200);
    expect(seen).toContain('Controller');
  });

  it('refuses a date that is not sensible', async () => {
    mock.setClockSource(ClockSource.Rtc);
    await expect(mock.setClock(12345)).rejects.toMatchObject({ status: 400, field: 'now' });
    await expect(mock.setClock(Number.NaN)).rejects.toMatchObject({ status: 400 });
  });

  it('is refused again once network time returns', async () => {
    mock.setClockSource(ClockSource.Rtc);
    await mock.setClock(START + 60);
    mock.setClockSource(ClockSource.Network);
    await expect(mock.setClock(START + 120)).rejects.toMatchObject({ status: 409 });
  });
});

describe('controller page', () => {
  it('reports the controller, with a time zone that starts as South Africa', async () => {
    const info = await mock.controllerInfo();
    expect(info.timeZone).toEqual({ name: 'Africa/Johannesburg', posix: 'SAST-2' });
    expect(info.wifi.ssid).toBeTruthy();
    expect(info.serial).toMatch(/^IRR-/);
    expect(info.uptimeSec).toBeGreaterThanOrEqual(0);
  });

  it('changes the time zone and announces it', async () => {
    const seen: string[] = [];
    mock.events((e) => {
      if (e.type === 'config') seen.push(e.resource);
    });
    const info = await mock.setTimeZone({
      name: 'Europe/London',
      posix: 'GMT0BST,M3.5.0/1,M10.5.0',
    });
    expect(info.timeZone.name).toBe('Europe/London');
    expect((await mock.controllerInfo()).timeZone.posix).toBe('GMT0BST,M3.5.0/1,M10.5.0');
    expect(seen).toContain('Controller');
  });

  it('refuses a time zone with no name or a rule it cannot read', async () => {
    await expect(mock.setTimeZone({ name: ' ', posix: 'SAST-2' })).rejects.toMatchObject({
      status: 400,
      field: 'name',
    });
    await expect(mock.setTimeZone({ name: 'Somewhere', posix: 'nonsense' })).rejects.toMatchObject({
      status: 400,
      field: 'posix',
    });
    expect((await mock.controllerInfo()).timeZone.name).toBe('Africa/Johannesburg');
  });

  it('lists the open source licences, each with its text', async () => {
    const list = await mock.licences();
    expect(list.length).toBeGreaterThanOrEqual(5);
    expect(list[0]).toMatchObject({ name: 'Web server component', licence: 'MIT' });
    expect(list.every((l) => l.text.includes(l.name))).toBe(true);
  });
});

describe('controller faults', () => {
  const fault = (code: string) => ({
    id: code,
    kind: AlertKind.Error,
    code,
    message: 'Outputs 3 to 10 are not responding.',
    since: START,
    dismissible: false,
  });

  it('blocks every start while an output fault is active', async () => {
    mock.raiseAlert(fault('OutputFault'));
    await expect(mock.startZone(1, { durationSec: 60, sourceId: 1 })).rejects.toMatchObject({
      status: 503,
      code: ErrorCode.OutputFault,
    });
    mock.clearAlert('OutputFault');
    await expect(mock.startZone(1, { durationSec: 60, sourceId: 1 })).resolves.toBeDefined();
  });

  it('keeps blocking a latched fault until a person clears it', async () => {
    mock.raiseAlert(fault('OutputFaultLatched'));
    await expect(mock.startZone(1, { durationSec: 60, sourceId: 1 })).rejects.toMatchObject({
      code: ErrorCode.OutputFault,
    });
    await mock.clearFault();
    expect(await mock.alerts()).toEqual([]);
    await expect(mock.startZone(1, { durationSec: 60, sourceId: 1 })).resolves.toBeDefined();
  });

  it('says so when there is no latched fault to clear', async () => {
    await expect(mock.clearFault()).rejects.toMatchObject({ status: 409 });
  });
});

describe('last starts', () => {
  it('lists what each zone that has run was last started with', async () => {
    const entries = await mock.lastStarts();
    expect(entries.find((e) => e.zoneId === 1)).toEqual({
      zoneId: 1,
      durationSec: 900,
      sourceId: 2,
    });
    expect(entries.some((e) => e.zoneId === 8)).toBe(false);
  });

  it('uses the time asked for, and the newest run', async () => {
    await mock.startZone(1, { durationSec: 600, sourceId: 1 });
    advance(100);
    await mock.stopZone(1);
    expect((await mock.lastStarts()).find((e) => e.zoneId === 1)).toEqual({
      zoneId: 1,
      durationSec: 600,
      sourceId: 1,
    });
  });

  it('leaves out a removed zone', async () => {
    await mock.deleteZone(1);
    expect((await mock.lastStarts()).some((e) => e.zoneId === 1)).toBe(false);
  });
});

describe('alerts', () => {
  const fault = {
    id: 'fault-9',
    kind: AlertKind.Error,
    code: 'OutputFault',
    message: 'Output 9 did not respond',
    since: START,
    dismissible: false,
  };

  it('raises, replaces and clears an alert, and announces each change', async () => {
    const seen: ControllerEvent[] = [];
    mock.events((e) => seen.push(e));

    mock.raiseAlert(fault);
    mock.raiseAlert({ ...fault, message: 'Changed' });
    expect(await mock.alerts()).toEqual([{ ...fault, message: 'Changed' }]);

    mock.clearAlert('fault-9');
    expect(await mock.alerts()).toEqual([]);
    expect(seen.filter((e) => e.type === 'alert')).toHaveLength(3);
  });
});

describe('a controller on its first run', () => {
  it('has its two sources but no zones, schedules or runs', async () => {
    const first = new MockController({ now: () => now, seed: 'SourcesOnly' });
    expect(await first.sources()).toHaveLength(2);
    expect(await first.zones()).toEqual([]);
    expect(await first.schedules()).toEqual([]);
    expect((await first.runs()).runs).toEqual([]);
    expect(await first.lastStarts()).toEqual([]);
  });

  it('lets the first zone be added on a free output', async () => {
    const first = new MockController({ now: () => now, seed: 'SourcesOnly' });
    const zone = await first.createZone({
      output: 3,
      name: 'Front lawn',
      allowedWater: AllowedWater.Either,
    });
    expect(zone.id).toBe(1);
  });
});

describe('reachability', () => {
  it('sends nothing and fails every call while unreachable, then says hello on reconnecting', async () => {
    const seen: ControllerEvent[] = [];
    mock.events((e) => seen.push(e));
    seen.length = 0;

    mock.setReachable(false);
    await expect(mock.zones()).rejects.toBeInstanceOf(TypeError);
    mock.raiseAlert({
      id: 'a',
      kind: AlertKind.Info,
      code: 'X',
      message: 'm',
      since: START,
      dismissible: true,
    });
    advance(10);
    expect(seen).toEqual([]);

    mock.setReachable(true);
    expect(seen).toEqual([{ type: 'hello', now: now }]);
    await expect(mock.zones()).resolves.toHaveLength(8);
  });

  it('stops the heartbeat timer while unreachable and restarts it afterwards', () => {
    vi.useFakeTimers();
    const seen: ControllerEvent[] = [];
    mock.events((e) => seen.push(e));
    mock.start();
    mock.setReachable(false);
    vi.advanceTimersByTime(30_000);
    expect(seen.filter((e) => e.type === 'heartbeat')).toEqual([]);
    mock.setReachable(true);
    vi.advanceTimersByTime(10_000);
    expect(seen.filter((e) => e.type === 'heartbeat')).toHaveLength(1);
    mock.stop();
    vi.useRealTimers();
  });
});

describe('copies', () => {
  it('returns copies, so a caller cannot change the mock by editing a result', async () => {
    const zones = await mock.zones();
    zones[0]!.name = 'Hacked';
    expect((await mock.zone(1)).name).toBe('Front lawn');
  });
});

describe('the site map', () => {
  it('has a layout of placed zones in the demo, each pointing at a real zone', async () => {
    const mock = new MockController({ now: () => now });
    const map = await mock.siteMap();
    const zones = await mock.zones();
    expect(map.present).toBe(true);
    expect(map.layout.zones.length).toBeGreaterThan(0);
    for (const placed of map.layout.zones) {
      expect(zones.some((z) => z.id === placed.zoneId)).toBe(true);
      expect(placed.points.length).toBeGreaterThanOrEqual(3);
      for (const p of placed.points) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(1);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(1);
      }
    }
  });

  it('has no map on a first run', async () => {
    const first = new MockController({ now: () => now, seed: 'SourcesOnly' });
    const map = await first.siteMap();
    expect(map.present).toBe(false);
    expect(map.layout.zones).toEqual([]);
  });
});

describe('a long demo list', () => {
  it('makes as many example zones as asked for, each on its own output', async () => {
    const big = new MockController({
      now: () => now,
      demoZones: 17,
      limits: { outputCount: 24 },
    });
    const zones = await big.zones();
    expect(zones).toHaveLength(17);
    expect(new Set(zones.map((z) => z.output)).size).toBe(17);
  });

  it('makes 8 by default', async () => {
    expect(await new MockController({ now: () => now }).zones()).toHaveLength(8);
  });
});

describe('search and filters', () => {
  const add = (mock: MockController, output: number) =>
    mock.createZone({ output, name: `Zone ${output}`, allowedWater: AllowedWater.Either });

  it('is off with a few zones', async () => {
    const mock = new MockController({ now: () => now });
    expect((await mock.settings()).searchAndFilters).toBe(false);
  });

  it('turns itself on the moment the zones go above ten, and announces it', async () => {
    const mock = new MockController({ now: () => now, limits: { outputCount: 24 } });
    const events: unknown[] = [];
    mock.events((e) => events.push(e));
    await add(mock, 11);
    await add(mock, 12);
    await add(mock, 13); // the 11th zone
    expect((await mock.settings()).searchAndFilters).toBe(true);
    expect(events).toContainEqual({ type: 'config', resource: 'Settings', rev: 2 });
  });

  it('stays off once the person has switched it off, whatever is added or removed', async () => {
    const mock = new MockController({ now: () => now, limits: { outputCount: 24 } });
    for (const output of [11, 12, 13]) await add(mock, output);
    await mock.updateSettings({ searchAndFilters: false });
    await add(mock, 14);
    await add(mock, 15);
    expect((await mock.settings()).searchAndFilters).toBe(false);
    await mock.updateSettings({ searchAndFilters: true });
    await mock.deleteZone(1);
    expect((await mock.settings()).searchAndFilters).toBe(true);
  });

  it('starts on when the demo already has more than ten zones', async () => {
    const mock = new MockController({
      now: () => now,
      demoZones: 17,
      limits: { outputCount: 24 },
    });
    expect((await mock.settings()).searchAndFilters).toBe(true);
  });
});
