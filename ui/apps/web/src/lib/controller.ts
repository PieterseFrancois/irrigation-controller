// SPDX-License-Identifier: MIT
import {
  DeviceAdapter,
  MockController,
  RepeatType,
  posixOffsetMin,
  type ScheduleRepeat,
  type ControllerAdapter,
} from '@irrigation/api';

/** True only for `pnpm dev`. Production builds and `pnpm dev:device` talk to a real controller. */
export const usingMock = import.meta.env.MODE === 'mock';

/** Development only: something is already happening, so the screens have live state to show. */
async function seedDemo(mock: MockController): Promise<void> {
  const minutes = (n: number) => n * 60;
  // A month of past runs first, so the run ids stay in the order they happened.
  mock.seedHistory();
  await mock.startZone(1, { durationSec: minutes(20), sourceId: 2 });
  await mock.startZone(2, { durationSec: minutes(5), sourceId: 2 });
  await mock.startZone(5, { durationSec: minutes(10), sourceId: 1 }); // waits: the other source is open

  // Schedules like the design's, so the list, the upcoming runs and the week grid have something to show.
  const everyDay = [true, true, true, true, true, true, true];
  const weekdays = [true, true, true, true, true, false, false];
  const once = new Date(Date.now() + 4 * 24 * 3600 * 1000).toISOString().slice(0, 10);
  const demo: {
    name: string;
    startTime: string;
    repeat: ScheduleRepeat;
    sourceId: 1 | 2;
    ids: number[];
    atOnce: number;
  }[] = [
    {
      name: 'Back lawns',
      startTime: '05:00',
      repeat: { type: RepeatType.Weekly, days: [false, true, false, true, false, true, false] },
      sourceId: 2,
      ids: [2, 8, 10],
      atOnce: 1,
    },
    {
      name: 'Beds and borders',
      startTime: '06:30',
      repeat: { type: RepeatType.Weekly, days: weekdays },
      sourceId: 1,
      ids: [3, 4, 5, 8],
      atOnce: 2,
    },
    {
      name: 'Pond top-up',
      startTime: '07:00',
      repeat: { type: RepeatType.Once, date: once, bypass: false },
      sourceId: 1,
      ids: [10],
      atOnce: 1,
    },
    {
      name: 'Front lawns',
      startTime: '18:30',
      repeat: { type: RepeatType.Weekly, days: everyDay },
      sourceId: 1,
      ids: [1, 2],
      atOnce: 2,
    },
  ];
  for (const d of demo) {
    await mock.createSchedule({
      name: d.name,
      startTime: d.startTime,
      repeat: d.repeat,
      sourceId: d.sourceId,
      zones: d.ids.map((zoneId, i) => ({
        zoneId,
        durationSec: (d.ids.length === 3 ? [1200, 1200, 600][i] : 900) ?? 900,
      })),
      zonesAtOnce: d.atOnce,
    });
  }
  await mock.createSchedule({
    name: 'Greenhouse mist',
    startTime: '12:00',
    repeat: { type: RepeatType.Weekly, days: everyDay },
    sourceId: 1,
    zones: [{ zoneId: 7, durationSec: 600 }],
    zonesAtOnce: 1,
    enabled: false,
  });
  await mock.createSchedule({
    name: 'Winter lawn feed',
    startTime: '07:00',
    repeat: { type: RepeatType.Weekly, days: [true, false, false, true, false, false, false] },
    sourceId: 1,
    zones: [{ zoneId: 1, durationSec: 900 }],
    zonesAtOnce: 1,
    season: { start: { month: 5, day: 1 }, end: { month: 8, day: 31 } },
  });

  // A schedule starting in 12 minutes, so the Dashboard's reminder and Skip have something to show.
  // Schedule times are the controller's local time, so work out the clock in its zone.
  const soonUtc = Date.now() / 1000 + minutes(12);
  const zone = (await mock.controllerInfo()).timeZone;
  const soon = new Date((soonUtc + posixOffsetMin(zone.posix, soonUtc) * 60) * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  await mock.createSchedule({
    name: 'Evening beds',
    startTime: `${pad(soon.getUTCHours())}:${pad(soon.getUTCMinutes())}`,
    repeat: { type: RepeatType.Weekly, days: [true, true, true, true, true, true, true] },
    sourceId: 1,
    zones: [
      { zoneId: 3, durationSec: minutes(20) },
      { zoneId: 4, durationSec: minutes(20) },
    ],
    zonesAtOnce: 1,
  });
}

/** The mock itself, in `pnpm dev` only, so the dev tools can poke it. Never set in a real build. */
export let devMock: MockController | undefined;

function createController(): ControllerAdapter {
  if (!usingMock) return new DeviceAdapter();
  // `?mock=empty` is a controller on its first run, to see the setup screens.
  const query = new URLSearchParams(window.location.search);
  const empty = query.get('mock') === 'empty';
  const mock = new MockController({
    latencyMs: 150,
    seed: empty ? 'SourcesOnly' : true,
    // A long list, so search and filters have something to find. More outputs than the dev board.
    demoZones: 17,
    limits: { outputCount: 24 },
    // `?setup` is a controller on its own hotspot, to see the Wi-Fi setup.
    setup: query.has('setup'),
    wifiJoinMs: 2500,
    // A join that works cuts this page off a few seconds later, as the real controller would.
    wifiHandoverMs: 5000,
  });
  mock.start();
  if (!empty) void seedDemo(mock);
  devMock = mock;
  return mock;
}

/** The one controller connection for the whole app. */
export const controller: ControllerAdapter = createController();
