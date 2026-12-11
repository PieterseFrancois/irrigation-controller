// SPDX-License-Identifier: MIT
import type { QueueItem, RunningItem, SearchAndFilters, Zone } from '@irrigation/api';

/** Search and filters appear on their own above this many zones. */
export const AUTO_THRESHOLD = 10;

export enum ZoneFilter {
  All = 'All',
  Running = 'Running',
  Queued = 'Queued',
}

/** The order the filters are listed in the menu. */
export const FILTERS: ZoneFilter[] = [ZoneFilter.All, ZoneFilter.Running, ZoneFilter.Queued];

/** Whether to show the search box and the filter: always, never, or from 11 zones up on Auto. */
export function showSearch(setting: SearchAndFilters, zoneCount: number): boolean {
  return setting === 'Auto' ? zoneCount > AUTO_THRESHOLD : setting;
}

/** Lower case, accents removed, extra spaces gone, so "Épine" is found by "epine". */
export function normalise(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Does the zone match what was typed? Nothing typed matches every zone. Digits match the zone's
 * number exactly ("1" finds zone 1, not 10 to 19) or appear in its name. Anything else matches
 * part of the name.
 */
export function matchesSearch(zone: Zone, query: string): boolean {
  const q = normalise(query);
  if (q === '') return true;
  const name = normalise(zone.name);
  if (/^\d+$/.test(q)) return String(zone.output) === q || name.includes(q);
  return name.includes(q);
}

export function matchesFilter(
  zone: Zone,
  filter: ZoneFilter,
  running: RunningItem[],
  queue: QueueItem[],
): boolean {
  switch (filter) {
    case ZoneFilter.All:
      return true;
    case ZoneFilter.Running:
      return running.some((r) => r.zoneId === zone.id);
    case ZoneFilter.Queued:
      return queue.some((q) => q.zoneId === zone.id);
  }
}

export type FilterCounts = Record<ZoneFilter, number>;

/** How many zones each filter would show, among the zones the search already matches. */
export function filterCounts(
  zones: Zone[],
  query: string,
  running: RunningItem[],
  queue: QueueItem[],
): FilterCounts {
  const found = zones.filter((z) => matchesSearch(z, query));
  const count = (filter: ZoneFilter) =>
    found.filter((z) => matchesFilter(z, filter, running, queue)).length;
  return {
    [ZoneFilter.All]: found.length,
    [ZoneFilter.Running]: count(ZoneFilter.Running),
    [ZoneFilter.Queued]: count(ZoneFilter.Queued),
  };
}

/** The chosen filter, or All if nothing would be left under it, so nobody is stuck on an empty list. */
export function effectiveFilter(filter: ZoneFilter, counts: FilterCounts): ZoneFilter {
  return counts[filter] === 0 ? ZoneFilter.All : filter;
}

/** The zones to show: those matching the search and the filter, in output order. */
export function visibleZones(
  zones: Zone[],
  query: string,
  filter: ZoneFilter,
  running: RunningItem[],
  queue: QueueItem[],
): Zone[] {
  return zones
    .filter((z) => matchesSearch(z, query) && matchesFilter(z, filter, running, queue))
    .sort((a, b) => a.output - b.output);
}
