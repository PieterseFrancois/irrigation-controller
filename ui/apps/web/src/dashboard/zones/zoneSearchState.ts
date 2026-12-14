// SPDX-License-Identifier: MIT
import { signal } from '@preact/signals';
import { ZoneFilter } from './zoneFilter';

/**
 * What the person has typed and chosen to narrow the zone list. It lives here, not in the card,
 * so it survives a trip to the map and back. It is not saved between visits: a quick way to find
 * a zone should start fresh.
 */
export const searchQuery = signal('');
export const searchFilter = signal<ZoneFilter>(ZoneFilter.All);

export function clearSearch(): void {
  searchQuery.value = '';
  searchFilter.value = ZoneFilter.All;
}
