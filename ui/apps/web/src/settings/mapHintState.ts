// SPDX-License-Identifier: MIT

const KEY = 'irrigation.mapEditorTip';

/** Whether the tip over the map is open. It starts open, and stays closed once it has been closed. */
export function readTipOpen(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== 'closed';
  } catch {
    return true;
  }
}

export function saveTipOpen(open: boolean): void {
  try {
    window.localStorage.setItem(KEY, open ? 'open' : 'closed');
  } catch {
    // Private browsing can refuse storage. The tip then starts open each time.
  }
}
