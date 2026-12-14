// SPDX-License-Identifier: MIT

/** Which page of Schedules an address means. */
export type SchedulesLocation = { page: 'List' } | { page: 'New' } | { page: 'Edit'; id: number };

/** The addresses of the Schedules pages. Links are built from these, so they cannot drift. */
export const schedulesPath = {
  list: '#/schedules',
  new: '#/schedules/new',
  edit: (id: number) => `#/schedules/${id}`,
};

/** Anything it does not know is the list. */
export function parseSchedulesPath(hash: string): SchedulesLocation {
  const parts = hash
    .replace(/^#/, '')
    .split('/')
    .filter((p) => p !== '');
  if (parts[0] !== 'schedules') return { page: 'List' };
  if (parts[1] === 'new') return { page: 'New' };
  const id = Number(parts[1]);
  return Number.isInteger(id) && id > 0 ? { page: 'Edit', id } : { page: 'List' };
}
