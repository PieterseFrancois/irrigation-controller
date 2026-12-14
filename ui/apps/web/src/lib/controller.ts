// SPDX-License-Identifier: MIT
import {
  DeviceAdapter,
  MockController,
  RepeatType,
  posixOffsetMin,
  type ControllerAdapter,
} from '@irrigation/api';

/** True only for `pnpm dev`. Production builds and `pnpm dev:device` talk to a real controller. */
export const usingMock = import.meta.env.MODE === 'mock';

/** Development only: something is already happening, so the screens have live state to show. */
async function seedDemo(mock: MockController): Promise<void> {
  const minutes = (n: number) => n * 60;
  await mock.startZone(1, { durationSec: minutes(20), sourceId: 2 });
  await mock.startZone(2, { durationSec: minutes(5), sourceId: 2 });
  await mock.startZone(5, { durationSec: minutes(10), sourceId: 1 }); // waits: the other source is open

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
