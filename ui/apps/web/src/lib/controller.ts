// SPDX-License-Identifier: MIT
import { AlertKind, DeviceAdapter, MockController, type ControllerAdapter } from '@irrigation/api';

/** True only for `pnpm dev`. Production builds and `pnpm dev:device` talk to a real controller. */
export const usingMock = import.meta.env.MODE === 'mock';

/** Development only: something is already happening, so the screens have live state to show. */
async function seedDemo(mock: MockController): Promise<void> {
  const minutes = (n: number) => n * 60;
  await mock.startZone(1, { durationSec: minutes(20), sourceId: 2 });
  await mock.startZone(2, { durationSec: minutes(5), sourceId: 2 });
  await mock.startZone(5, { durationSec: minutes(10), sourceId: 1 }); // waits: the other source is open
  mock.raiseAlert({
    id: 'fault-output-9',
    kind: AlertKind.Error,
    code: 'OutputFault',
    message: 'Output 9 did not respond.',
    params: { zoneOutput: 9 },
    since: Math.floor(Date.now() / 1000),
    dismissible: false,
  });
}

function createController(): ControllerAdapter {
  if (!usingMock) return new DeviceAdapter();
  const mock = new MockController({ latencyMs: 150 });
  mock.start();
  void seedDemo(mock);
  return mock;
}

/** The one controller connection for the whole app. */
export const controller: ControllerAdapter = createController();
