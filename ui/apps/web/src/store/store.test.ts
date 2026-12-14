// SPDX-License-Identifier: MIT
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AlertKind,
  AllowedWater,
  ClockSource,
  MockController,
  SourceState,
  WifiJoinState,
  WifiMode,
  type Alert,
  type ControllerEvent,
  type EventHandler,
} from '@irrigation/api';
import { LoadStatus } from './resource';
import { Connection, createStore, remainingSec } from './store';

const START = 1_800_000_000;

let now: number;
let mock: MockController;
let stops: (() => void)[];

beforeEach(() => {
  now = START;
  mock = new MockController({ now: () => now });
  stops = [];
});

afterEach(() => {
  stops.forEach((stop) => stop());
  vi.useRealTimers();
});

function connect(options = {}) {
  const store = createStore(mock, { wallClock: () => now, ...options });
  stops.push(store.start());
  return store;
}

/** Replace the stream so a test can send events by hand. */
function manualStream(): { send: EventHandler } {
  let handler: EventHandler = () => {};
  mock.events = (h) => {
    handler = h;
    return () => {};
  };
  return { send: (event: ControllerEvent) => handler(event) };
}

const alert = (id: string): Alert => ({
  id,
  kind: AlertKind.Error,
  code: 'OutputFault',
  message: 'Output fault',
  since: START,
  dismissible: false,
});

describe('loading', () => {
  it('fetches everything once the controller says hello', async () => {
    const store = connect();
    expect(store.connection.value).toBe(Connection.Online);
    await vi.waitFor(() => expect(store.nextSchedule.status.value).toBe(LoadStatus.Ready));
    await vi.waitFor(() => expect(store.zones.status.value).toBe(LoadStatus.Ready));
    expect(store.zones.data.value).toHaveLength(8);
    expect(store.sources.data.value).toHaveLength(2);
    expect(store.settings.data.value?.maxZonesAtOnce).toBe(2);
    expect(store.limits.data.value?.maxRunSec).toBe(3600);
    expect(store.running.data.value).toEqual([]);
  });

  it('fetches again on a reconnection', async () => {
    const stream = manualStream();
    const store = connect();
    stream.send({ type: 'hello', now: START });
    await vi.waitFor(() => expect(store.zones.data.value).toHaveLength(8));

    await mock.deleteZone(8); // changed while the stream was down: no event reached the store
    stream.send({ type: 'hello', now: START });
    await vi.waitFor(() => expect(store.zones.data.value).toHaveLength(7));
  });

  it('looks zones and sources up by id', async () => {
    const store = connect();
    await vi.waitFor(() => expect(store.zones.data.value).toBeDefined());
    await vi.waitFor(() => expect(store.sources.data.value).toBeDefined());
    expect(store.zonesById.value.get(3)?.name).toBe('Veg beds');
    expect(store.sourcesById.value.get(2)?.name).toBe('Recycled');
  });

  it('offers the second source only with dual source on', async () => {
    const store = connect();
    await vi.waitFor(() => expect(store.activeSources.value).toHaveLength(2));
    await mock.updateSettings({ dualSource: false });
    await vi.waitFor(() => expect(store.activeSources.value.map((s) => s.id)).toEqual([1]));
  });
});

describe('controller page data', () => {
  it('loads the controller info, and notes when the controller was last heard', async () => {
    const stream = manualStream();
    const store = connect();
    expect(store.lastHeardAt.value).toBeUndefined();
    stream.send({ type: 'hello', now: START });
    await vi.waitFor(() => expect(store.controllerInfo.data.value?.serial).toBeTruthy());
    expect(store.lastHeardAt.value).toBe(START);
    stream.send({ type: 'heartbeat' });
    expect(store.lastHeardAt.value).toBeGreaterThanOrEqual(START);
  });

  it('reads the info again when the time zone changes', async () => {
    const store = connect();
    await vi.waitFor(() => expect(store.controllerInfo.data.value).toBeDefined());
    await mock.setTimeZone({ name: 'Europe/London', posix: 'GMT0BST,M3.5.0/1,M10.5.0' });
    await vi.waitFor(() =>
      expect(store.controllerInfo.data.value?.timeZone.name).toBe('Europe/London'),
    );
  });
});

describe('the clock', () => {
  it('follows the controllers clock when it is set by hand', async () => {
    const store = connect();
    await vi.waitFor(() => expect(store.clock.data.value?.source).toBe('Network'));
    mock.setClockSource(ClockSource.Rtc);
    await mock.setClock(START + 7200);
    await vi.waitFor(() => expect(store.clock.data.value?.source).toBe('Manual'));
    await vi.waitFor(() => expect(store.nowSec.value).toBeGreaterThanOrEqual(START + 7200));
  });
});

describe('live events', () => {
  it('follows a run from start to finish', async () => {
    const store = connect();
    await vi.waitFor(() => expect(store.running.data.value).toEqual([]));

    await mock.startZone(1, { durationSec: 30, sourceId: 1 });
    expect(store.running.data.value).toMatchObject([{ zoneId: 1, sourceId: 1 }]);
    expect(store.sourceStatus.data.value?.find((s) => s.id === 1)?.state).toBe(SourceState.Open);

    const version = store.runsVersion.value;
    now += 30;
    mock.tick();
    expect(store.running.data.value).toEqual([]);
    expect(store.sourceStatus.data.value?.find((s) => s.id === 1)?.state).toBe(SourceState.Closed);
    expect(store.runsVersion.value).toBe(version + 1);
  });

  it('follows the queue, bypass and override', async () => {
    const store = connect();
    await vi.waitFor(() => expect(store.queue.data.value).toEqual([]));

    await mock.startZone(1, { durationSec: 60, sourceId: 1 });
    await mock.startZone(2, { durationSec: 60, sourceId: 2 });
    expect(store.queue.data.value).toHaveLength(1);

    await mock.armBypass(2, true);
    expect(store.bypass.data.value).toMatchObject({ armed: true, sourceId: 2 });

    await mock.startOverride(true);
    expect(store.override.data.value?.active).toBe(true);
    expect(store.queue.data.value).toEqual([]); // the override started the waiting zone
    expect(store.running.data.value).toHaveLength(2);
  });

  it('fetches again when a configuration change is announced', async () => {
    const store = connect();
    await vi.waitFor(() => expect(store.zones.data.value).toHaveLength(8));

    await mock.createZone({ output: 12, name: 'Pots', allowedWater: AllowedWater.Either });
    await vi.waitFor(() => expect(store.zones.data.value).toHaveLength(9));
    await vi.waitFor(() => expect(store.outputs.data.value?.[11]?.use).toBe('Zone'));

    await mock.updateSource(2, { name: 'Grey water' });
    await vi.waitFor(() => expect(store.sourcesById.value.get(2)?.name).toBe('Grey water'));

    await mock.updateSettings({ maxZonesAtOnce: 4 });
    await vi.waitFor(() => expect(store.settings.data.value?.maxZonesAtOnce).toBe(4));

    await mock.deleteSchedule(1);
    await vi.waitFor(() => expect(store.schedules.data.value).toEqual([]));
    await vi.waitFor(() => expect(store.nextSchedule.data.value).toBeNull());
  });

  it('loads the site map and fetches it again when it changes', async () => {
    const stream = manualStream();
    const store = connect();
    stream.send({ type: 'hello', now: START });
    await vi.waitFor(() => expect(store.siteMap.data.value?.present).toBe(true));
    expect(store.siteMap.data.value?.layout.zones.length).toBeGreaterThan(0);

    const refetch = vi.spyOn(mock, 'siteMap');
    stream.send({ type: 'config', resource: 'Map', rev: 2 });
    await vi.waitFor(() => expect(refetch).toHaveBeenCalledTimes(1));
  });

  it('adds, replaces and clears alerts', async () => {
    const stream = manualStream();
    const store = connect();
    stream.send({ type: 'hello', now: START });
    await vi.waitFor(() => expect(store.alerts.data.value).toEqual([]));

    stream.send({ type: 'alert', raised: alert('a') });
    stream.send({ type: 'alert', raised: alert('b') });
    stream.send({ type: 'alert', raised: { ...alert('a'), message: 'Changed' } });
    expect(store.alerts.data.value?.map((a) => a.id).sort()).toEqual(['a', 'b']);
    expect(store.alerts.data.value?.find((a) => a.id === 'a')?.message).toBe('Changed');

    stream.send({ type: 'alert', cleared: 'a' });
    expect(store.alerts.data.value?.map((a) => a.id)).toEqual(['b']);
  });
});

describe('the Wi-Fi state', () => {
  it('loads whether the controller is on a network or on its own hotspot', async () => {
    mock.setSetupMode(true);
    const store = connect();
    await vi.waitFor(() => expect(store.wifi.data.value?.mode).toBe(WifiMode.Hotspot));
    expect(store.wifi.data.value?.hotspotName).toBe('Irrigation-Setup-A1B2');
  });

  it('follows a join as the controller reports it', async () => {
    const store = connect();
    await vi.waitFor(() => expect(store.wifi.data.value).toBeDefined());
    const stream = manualStream();
    store.start();
    stream.send({
      type: 'wifi',
      status: {
        mode: WifiMode.Station,
        ssid: 'Cafe Open',
        join: WifiJoinState.Joined,
        address: '192.168.1.9',
      },
    });
    expect(store.wifi.data.value).toMatchObject({ ssid: 'Cafe Open', join: WifiJoinState.Joined });
  });
});

describe('last starts', () => {
  it('knows what each zone last ran with, and learns from a new run', async () => {
    const store = connect();
    await vi.waitFor(() => expect(store.lastStarts.data.value).toBeDefined());
    // The seeded history: zone 1 ran 15 minutes on the second source.
    expect(store.lastStarts.data.value?.get(1)).toEqual({ durationSec: 900, sourceId: 2 });
    expect(store.lastStarts.data.value?.has(8)).toBe(false);

    await mock.startZone(1, { durationSec: 120, sourceId: 1 });
    now += 120;
    mock.tick();
    expect(store.lastStarts.data.value?.get(1)).toEqual({ durationSec: 120, sourceId: 1 });
  });
});

describe('connection', () => {
  it('goes offline after silence and recovers on the next event', () => {
    vi.useFakeTimers();
    const stream = manualStream();
    const store = connect({ heartbeatTimeoutMs: 30_000 });
    expect(store.connection.value).toBe(Connection.Connecting);

    stream.send({ type: 'heartbeat' });
    expect(store.connection.value).toBe(Connection.Online);

    vi.advanceTimersByTime(29_999);
    expect(store.connection.value).toBe(Connection.Online);
    stream.send({ type: 'heartbeat' }); // resets the silence timer
    vi.advanceTimersByTime(29_999);
    expect(store.connection.value).toBe(Connection.Online);

    expect(store.online.value).toBe(true);
    vi.advanceTimersByTime(1);
    expect(store.connection.value).toBe(Connection.Offline);
    expect(store.online.value).toBe(false);

    stream.send({ type: 'heartbeat' });
    expect(store.connection.value).toBe(Connection.Online);
    expect(store.online.value).toBe(true);
  });

  it('goes offline 30 seconds after the mock controller stops sending heartbeats', () => {
    vi.useFakeTimers();
    const store = connect();
    mock.start(); // the real timer that sends a heartbeat every 10 seconds
    vi.advanceTimersByTime(40_000);
    expect(store.connection.value).toBe(Connection.Online);

    mock.stop();
    vi.advanceTimersByTime(29_000);
    expect(store.connection.value).toBe(Connection.Online);
    vi.advanceTimersByTime(2_000);
    expect(store.connection.value).toBe(Connection.Offline);

    mock.start();
    vi.advanceTimersByTime(10_000);
    expect(store.connection.value).toBe(Connection.Online);
  });

  it('goes offline when the stream never starts', () => {
    vi.useFakeTimers();
    manualStream();
    const store = connect({ heartbeatTimeoutMs: 30_000 });
    vi.advanceTimersByTime(30_000);
    expect(store.connection.value).toBe(Connection.Offline);
  });

  it('stops its timers when disconnected', () => {
    vi.useFakeTimers();
    manualStream();
    const store = createStore(mock, { wallClock: () => now });
    store.start()();
    vi.advanceTimersByTime(60_000);
    expect(store.connection.value).toBe(Connection.Connecting);
  });
});

describe('controller clock', () => {
  it('counts in controller time, not device time', () => {
    vi.useFakeTimers();
    const stream = manualStream();
    const store = connect();
    stream.send({ type: 'hello', now: START + 3600 }); // the controller is an hour ahead

    now += 1;
    vi.advanceTimersByTime(1000);
    expect(store.nowSec.value).toBe(START + 3601);
  });

  it('works out the time left on a running zone', () => {
    const item = { zoneId: 1, sourceId: 1 as const, startedAt: 1000, plannedSec: 600 };
    expect(remainingSec(item, 1000)).toBe(600);
    expect(remainingSec(item, 1250)).toBe(350);
    expect(remainingSec(item, 1600)).toBe(0);
    expect(remainingSec(item, 2000)).toBe(0);
  });
});
