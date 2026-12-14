// SPDX-License-Identifier: MIT
import { SegmentedSwitch } from '@irrigation/components';
import { historyPath } from '../lib/historyRoute';
import { historyLocation } from '../lib/router';
import { PageHeader } from '../layout/PageHeader';
import { HistoryZones } from './HistoryZones';
import { RunsList } from './RunsList';
import { ZoneHistoryPage } from './ZoneHistoryPage';

const TABS = [
  { value: 'Zones', label: 'Zones' },
  { value: 'Runs', label: 'Runs' },
];

/** History: the water used, by zone, and every run. A zone has a page of its own below it. */
export function HistoryPage() {
  const location = historyLocation.value;
  if (location.page === 'Zone') return <ZoneHistoryPage id={location.id} />;
  return (
    <>
      <PageHeader
        title="History"
        action={
          <SegmentedSwitch
            options={TABS}
            value={location.page}
            onChange={(tab) => {
              window.location.hash = tab === 'Runs' ? historyPath.runs : historyPath.zones;
            }}
            label="History view"
          />
        }
      />
      {location.page === 'Runs' ? (
        <div class="mx-auto flex min-h-0 w-full max-w-[760px] flex-1 flex-col">
          <RunsList />
        </div>
      ) : (
        <HistoryZones />
      )}
    </>
  );
}
