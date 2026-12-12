// SPDX-License-Identifier: MIT
import { LayoutGrid, SlidersHorizontal } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { Notice, NoticeTone, SettingsRow, SettingsSection, Toggle } from '@irrigation/components';
import { controller } from '../lib/controller';
import { settingsPath } from '../lib/settingsRoute';
import { store } from '../store';
import { changeSettings } from './changes';
import { zoneOutputLabel } from './model';

/** The top of Settings: a card for each group. Groups are added here as their pages are built. */
export function SettingsHome() {
  const [problem, setProblem] = useState<string | undefined>();
  const settings = store.settings.data.value;
  const zoneCount = store.zones.data.value?.length;
  const outputs = store.outputs.data.value;
  const online = store.online.value;

  async function setSearchAndFilters(on: boolean): Promise<void> {
    setProblem(
      await changeSettings({ controller, settings: store.settings }, { searchAndFilters: on }),
    );
  }

  return (
    <>
      {problem ? (
        <div class="mb-4">
          <Notice tone={NoticeTone.Error}>{problem}</Notice>
        </div>
      ) : null}
      <div class="md:grid md:grid-cols-2 md:items-start md:gap-x-6">
        <SettingsSection label="Zones">
          <SettingsRow
            icon={LayoutGrid}
            title="Manage zones"
            subtitle={outputs ? zoneOutputLabel(outputs) : undefined}
            value={zoneCount}
            href={settingsPath.zones}
          />
          <SettingsRow
            icon={SlidersHorizontal}
            title="Search and filters"
            subtitle="Zone lists. Turns on by itself above 10 zones"
            control={
              <Toggle
                label="Search and filters"
                checked={settings?.searchAndFilters ?? false}
                onChange={(on) => void setSearchAndFilters(on)}
                disabled={!settings || !online}
              />
            }
          />
        </SettingsSection>
      </div>
    </>
  );
}
