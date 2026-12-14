// SPDX-License-Identifier: MIT

/** Which page of History an address means. */
export type HistoryLocation = { page: 'Zones' } | { page: 'Runs' } | { page: 'Zone'; id: number };

/** The addresses of the History pages. Links are built from these, so they cannot drift. */
export const historyPath = {
  zones: '#/history',
  runs: '#/history/runs',
  zone: (id: number) => `#/history/zones/${id}`,
};

/** Anything it does not know is the Zones tab. */
export function parseHistoryPath(hash: string): HistoryLocation {
  const parts = hash
    .replace(/^#/, '')
    .split('/')
    .filter((p) => p !== '');
  if (parts[0] !== 'history') return { page: 'Zones' };
  if (parts[1] === 'runs') return { page: 'Runs' };
  if (parts[1] === 'zones') {
    const id = Number(parts[2]);
    if (Number.isInteger(id) && id > 0) return { page: 'Zone', id };
  }
  return { page: 'Zones' };
}
