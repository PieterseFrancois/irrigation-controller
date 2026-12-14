// SPDX-License-Identifier: MIT
import { useEffect } from 'preact/hooks';
import { FilterMenu, SearchField } from '@irrigation/components';
import type { QueueItem, RunningItem, Zone } from '@irrigation/api';
import { useIsTablet } from '../../lib/media';
import { FILTERS, effectiveFilter, filterCounts } from './zoneFilter';
import { searchFilter, searchQuery } from './zoneSearchState';

/** The search box and the filter button above the zone list. */
export function ZoneSearchBar({
  zones,
  running,
  queue,
}: {
  zones: Zone[];
  running: RunningItem[];
  queue: QueueItem[];
}) {
  const tablet = useIsTablet();
  const counts = filterCounts(zones, searchQuery.value, running, queue);
  const filter = effectiveFilter(searchFilter.value, counts);

  // If nothing is left under the chosen filter, go back to All and stay there.
  useEffect(() => {
    if (filter !== searchFilter.value) searchFilter.value = filter;
  });

  return (
    <div class="mb-3 flex items-center gap-2">
      <div class="min-w-0 flex-1">
        <SearchField
          value={searchQuery.value}
          onChange={(value) => (searchQuery.value = value)}
          placeholder={tablet ? 'Find a zone by number or name' : 'Find a zone'}
          label="Search zones"
          slim={!tablet}
        />
      </div>
      <FilterMenu
        label="Show zones"
        slim={!tablet}
        value={filter}
        onChange={(value) => (searchFilter.value = value)}
        options={FILTERS.map((f) => ({ value: f, label: f, count: counts[f] }))}
      />
    </div>
  );
}
