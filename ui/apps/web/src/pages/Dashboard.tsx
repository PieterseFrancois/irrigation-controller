// SPDX-License-Identifier: MIT
import { Square } from 'lucide-preact';
import { useState } from 'preact/hooks';
import type { Zone } from '@irrigation/api';
import { Button, ButtonVariant } from '@irrigation/components';
import { controller } from '../lib/controller';
import { useIsTablet } from '../lib/media';
import { PageHeader } from '../layout/PageHeader';
import { StatusPanel } from '../dashboard/StatusPanel';
import { StartPanel, StartSheet } from '../dashboard/StartSheet';
import { ZonesCard } from '../dashboard/ZonesCard';

export function Dashboard() {
  const [starting, setStarting] = useState<Zone | null>(null);
  const tablet = useIsTablet();
  return (
    <>
      <PageHeader
        title="Dashboard"
        action={
          <Button
            variant={ButtonVariant.Stop}
            icon={Square}
            onClick={() => void controller.stopAll().catch(console.error)}
          >
            Stop all
          </Button>
        }
      />
      <div class="flex flex-col gap-3 md:landscape:grid md:landscape:grid-cols-[1fr_384px] md:landscape:items-start">
        <ZonesCard onStart={setStarting} selectedZoneId={starting?.id} />
        {tablet && starting ? (
          <StartPanel zone={starting} onClose={() => setStarting(null)} />
        ) : (
          <StatusPanel />
        )}
      </div>
      <StartSheet zone={tablet ? null : starting} onClose={() => setStarting(null)} />
      {/* Room for the status panel that floats above the tab bar on a phone. */}
      <div aria-hidden class="h-40 md:hidden" />
    </>
  );
}
