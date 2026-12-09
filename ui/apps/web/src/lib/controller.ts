// SPDX-License-Identifier: MIT
import { DeviceAdapter, MockController, type ControllerAdapter } from '@irrigation/api';

/** True only for `pnpm dev`. Production builds and `pnpm dev:device` talk to a real controller. */
export const usingMock = import.meta.env.MODE === 'mock';

function createController(): ControllerAdapter {
  if (!usingMock) return new DeviceAdapter();
  const mock = new MockController({ latencyMs: 150 });
  mock.start();
  return mock;
}

/** The one controller connection for the whole app. */
export const controller: ControllerAdapter = createController();
