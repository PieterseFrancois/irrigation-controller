// SPDX-License-Identifier: MIT
import { Square } from 'lucide-preact';
import { Button, ButtonVariant } from '@irrigation/components';
import { controller } from '../lib/controller';
import { PageHeader } from '../layout/PageHeader';
import { StatusPanel } from '../dashboard/StatusPanel';
import { ZonesCard } from '../dashboard/ZonesCard';

export function Dashboard() {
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
      <div class="flex flex-col gap-3 md:grid md:grid-cols-[1fr_320px] md:items-start">
        <ZonesCard />
        <StatusPanel />
      </div>
      {/* Room for the status panel that floats above the tab bar on a phone. */}
      <div aria-hidden class="h-40 md:hidden" />
    </>
  );
}
