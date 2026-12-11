// SPDX-License-Identifier: MIT
import { signal } from '@preact/signals';

const KEY = 'irrigation.setupHidden';

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) === 'true';
  } catch {
    return false; // storage can be blocked, for example in a private window
  }
}

/** Whether the compact setup card has been put away on this device. */
export const setupHidden = signal(read());

export function hideSetup(): void {
  setupHidden.value = true;
  try {
    window.localStorage.setItem(KEY, 'true');
  } catch {
    // The card just comes back next time.
  }
}
