// SPDX-License-Identifier: MIT
import { Square } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { Zone } from '@irrigation/api';
import { Button, ButtonVariant } from '@irrigation/components';
import { useIsTablet } from '../lib/media';
import { PageHeader } from '../layout/PageHeader';
import { StatusPanel } from '../dashboard/StatusPanel';
import { DashboardNotices } from '../dashboard/DashboardNotices';
import { SetupChecklist } from '../dashboard/SetupChecklist';
import { needsSetup } from '../dashboard/setupModel';
import { store } from '../store';
import { StopAllDialog } from '../dashboard/StopAllDialog';
import { ZonePanel, ZoneSheet } from '../dashboard/ZoneDetail';
import { ZonesCard } from '../dashboard/ZonesCard';

export function Dashboard() {
  const [selected, setSelected] = useState<Zone | null>(null);
  const [confirmingStopAll, setConfirmingStopAll] = useState(false);
  const tablet = useIsTablet();
  // With no zones there is nothing to water, so the first run shows the setup checklist.
  const setup = needsSetup(store.zones.data.value?.length);
  return (
    <>
      <PageHeader
        title="Dashboard"
        action={
          <Button
            variant={ButtonVariant.Stop}
            icon={Square}
            disabled={setup}
            onClick={() => setConfirmingStopAll(true)}
          >
            Stop all
          </Button>
        }
      />
      <StopAllDialog open={confirmingStopAll} onClose={() => setConfirmingStopAll(false)} />
      <DashboardNotices />
      <div class="flex flex-col gap-3 md:landscape:grid md:landscape:grid-cols-[1fr_384px] md:landscape:items-start">
        {setup ? (
          <SetupChecklist />
        ) : (
          <ZonesCard onSelect={setSelected} selectedZoneId={selected?.id} />
        )}
        {tablet && selected ? (
          <ZonePanel zone={selected} onClose={() => setSelected(null)} />
        ) : (
          <StatusPanel />
        )}
      </div>
      <ZoneSheet zone={tablet ? null : selected} onClose={() => setSelected(null)} />
      {/* Room for the status panel that floats above the tab bar on a phone. */}
      <div aria-hidden class="h-40 md:hidden" />
    </>
  );
}
