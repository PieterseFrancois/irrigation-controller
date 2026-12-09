// SPDX-License-Identifier: MIT
import { usingMock } from '../lib/controller';

/**
 * Development only. Says which controller the app is using, so a mock is never mistaken for the device.
 * It is removed from production builds because import.meta.env.DEV is false there.
 */
export function DevBadge() {
  if (!import.meta.env.DEV) return null;
  return (
    <div
      class="pointer-events-none fixed top-2 right-2 z-50 rounded-sm border border-edge bg-inset px-2 py-1 text-caption text-text"
      role="status"
    >
      Dev: {usingMock ? 'mock controller' : 'real device'}
    </div>
  );
}
