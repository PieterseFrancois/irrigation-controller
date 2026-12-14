// SPDX-License-Identifier: MIT
import { Square } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { Zone } from '@irrigation/api';
import { Button, ButtonSize, ButtonVariant } from '@irrigation/components';
import { useIsTablet, useIsWideLayout } from '../lib/media';
import { PageHeader } from '../layout/PageHeader';
import { StatusPanel } from '../dashboard/status/StatusPanel';
import { DashboardNotices } from '../dashboard/notices/DashboardNotices';
import { ScheduleReminder } from '../dashboard/notices/ScheduleReminder';
import { SetupChecklist } from '../dashboard/checklist/SetupChecklist';
import { needsSetup } from '../dashboard/checklist/setupModel';
import { store } from '../store';
import { StopAllDialog } from '../dashboard/status/StopAllDialog';
import { ZonePanel, ZoneSheet } from '../dashboard/zones/ZoneDetail';
import { ZonesCard } from '../dashboard/zones/ZonesCard';

export function Dashboard() {
  const [selected, setSelected] = useState<Zone | null>(null);
  const [confirmingStopAll, setConfirmingStopAll] = useState(false);
  const tablet = useIsTablet();
  const wide = useIsWideLayout();
  // With no zones there is nothing to water, so the first run shows the setup checklist.
  const setup = needsSetup(store.zones.data.value?.length);
  const zoneOpen = tablet && selected;
  // On a wide screen the next schedule sits inside the dark card on the right, whether that card
  // is the status or a zone's panel.
  const notice = wide ? <ScheduleReminder class="mb-3" /> : undefined;
  const rightPanel = zoneOpen ? (
    <ZonePanel zone={selected} onClose={() => setSelected(null)} notice={notice} />
  ) : (
    <StatusPanel notice={notice} />
  );
  return (
    <>
      <PageHeader
        title="Dashboard"
        action={
          <Button
            variant={ButtonVariant.Stop}
            size={tablet ? ButtonSize.Normal : ButtonSize.Slim}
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
      {/* Beside the zones on a wide screen the reminder sits in the right column instead. */}
      {wide ? null : <ScheduleReminder class="mb-3" />}
      <div class="flex flex-col gap-3 min-h-0 min-w-0 flex-1 md:landscape:grid md:landscape:grid-cols-[1fr_384px] md:landscape:grid-rows-[minmax(0,1fr)]">
        {setup ? (
          <SetupChecklist />
        ) : (
          <ZonesCard onSelect={setSelected} selectedZoneId={selected?.id} />
        )}
        {rightPanel}
      </div>
      <ZoneSheet zone={tablet ? null : selected} onClose={() => setSelected(null)} />
    </>
  );
}
