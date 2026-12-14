// SPDX-License-Identifier: MIT
import {
  Clock,
  Cpu,
  Droplet,
  Info,
  LayoutGrid,
  Lock,
  Rows3,
  Share2,
  SlidersHorizontal,
  TriangleAlert,
} from 'lucide-preact';
import { useState } from 'preact/hooks';
import { SOURCE_ICONS } from '@irrigation/components';
import {
  Button,
  ButtonVariant,
  Dialog,
  HoldButton,
  HoldTone,
  Notice,
  NoticeTone,
  SettingsRow,
  SettingsSection,
  Toggle,
} from '@irrigation/components';
import { controller } from '../lib/controller';
import { settingsPath } from '../lib/settingsRoute';
import { store } from '../store';
import { changeSettings } from './changes';
import { SiteMapCard } from './MapSettings';
import { MostZonesSheet, ReminderSheet } from './WateringSheets';
import { HoldConfirmDialog } from './HoldConfirmDialog';
import { OneAtATimeOffDialog } from './OneAtATimeOffDialog';
import { describeError, zoneOutputLabel } from './model';
import { reminderRowLabel } from './wateringModel';
import { dualOffImpact, dualOffText, sourceOrdinal, sourceWiringLabel } from './sourceModel';

/** The top of Settings: a card for each group. Groups are added here as their pages are built. */
export function SettingsHome() {
  const [problem, setProblem] = useState<string | undefined>();
  const settings = store.settings.data.value;
  const zoneCount = store.zones.data.value?.length;
  const outputs = store.outputs.data.value;
  const online = store.online.value;

  const sources = store.sources.data.value;
  const info = store.controllerInfo.data.value;
  const [first, second] = [sources?.find((s) => s.id === 1), sources?.find((s) => s.id === 2)];
  const [confirmingDualOff, setConfirmingDualOff] = useState(false);
  const [confirmingOverride, setConfirmingOverride] = useState(false);
  const [choosing, setChoosing] = useState<'zones' | 'reminder' | undefined>();
  const [confirmingOneAtATimeOff, setConfirmingOneAtATimeOff] = useState(false);
  const override = store.override.data.value;

  async function setDualSource(on: boolean): Promise<void> {
    setConfirmingDualOff(false);
    setProblem(await changeSettings({ controller, settings: store.settings }, { dualSource: on }));
    // Turning it off moves zones and schedules to the first source, so they are read again.
    void store.zones.refresh();
    void store.schedules.refresh();
    void store.sources.refresh();
    void store.outputs.refresh();
  }

  async function setOneAtATime(on: boolean): Promise<void> {
    setConfirmingOneAtATimeOff(false);
    setProblem(
      await changeSettings({ controller, settings: store.settings }, { oneSourceAtATime: on }),
    );
  }

  async function clearBoth(): Promise<void> {
    try {
      await controller.clearOverride();
      store.override.set({ active: false });
      setProblem(undefined);
    } catch (error) {
      setProblem(describeError(error));
    }
  }

  async function runBoth(): Promise<void> {
    setConfirmingOverride(false);
    try {
      store.override.set(await controller.startOverride(true));
      setProblem(undefined);
    } catch (error) {
      setProblem(describeError(error));
    }
  }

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
      <div class="md:landscape:grid md:landscape:grid-cols-2 md:landscape:items-start md:landscape:gap-x-6">
        <div>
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
          <SettingsSection label="Watering">
            <SettingsRow
              icon={Rows3}
              title="Most zones at once"
              subtitle="Caps every schedule"
              value={settings?.maxZonesAtOnce}
              onClick={() => setChoosing('zones')}
              disabled={!settings || !online}
            />
            <SettingsRow
              icon={Clock}
              title="Next run reminder"
              subtitle="Shown on the dashboard"
              value={settings ? reminderRowLabel(settings.nextRunReminderMin) : undefined}
              onClick={() => setChoosing('reminder')}
              disabled={!settings || !online}
            />
          </SettingsSection>
          <SiteMapCard />
          <SettingsSection label="Controller">
            <SettingsRow
              icon={Cpu}
              title="Controller"
              subtitle={info ? `Firmware ${info.firmwareVersion}` : undefined}
              value={online ? 'Online' : 'Offline'}
              href={settingsPath.controller}
            />
          </SettingsSection>
        </div>
        <div>
          <SettingsSection label="Water sources">
            <SettingsRow
              icon={Share2}
              title="Dual water source setup"
              subtitle="Adds a water choice when starting a zone"
              control={
                <Toggle
                  label="Dual water source setup"
                  checked={settings?.dualSource ?? false}
                  onChange={(on) => (on ? void setDualSource(true) : setConfirmingDualOff(true))}
                  disabled={!settings || !online}
                />
              }
            />
            {[first, settings?.dualSource ? second : undefined].map((source) =>
              source ? (
                <SettingsRow
                  key={source.id}
                  icon={SOURCE_ICONS[source.icon] ?? Droplet}
                  iconColour={source.colour}
                  eyebrow={sourceOrdinal(source.id)}
                  title={source.name}
                  subtitle={sourceWiringLabel(source)}
                  value="Edit"
                  href={settingsPath.source(source.id)}
                />
              ) : null,
            )}
            {settings?.dualSource ? (
              <SettingsRow
                icon={Lock}
                title="One source at a time"
                subtitle={
                  settings.oneSourceAtATime
                    ? 'Asks you to confirm when you change it'
                    : `Off: ${first?.name ?? 'The first source'} and ${second?.name ?? 'the second source'} can run together`
                }
                control={
                  <Toggle
                    label="One source at a time"
                    checked={settings.oneSourceAtATime}
                    onChange={(on) =>
                      on ? void setOneAtATime(true) : setConfirmingOneAtATimeOff(true)
                    }
                    disabled={!online}
                  />
                }
              />
            ) : null}
            {settings?.dualSource && settings.oneSourceAtATime ? (
              <div class="py-4">
                {override?.active ? (
                  <div class="flex flex-col gap-3">
                    <div
                      role="status"
                      class="flex items-center gap-3 rounded-lg border border-warning bg-warning-bg px-4 py-3 text-warning"
                    >
                      <TriangleAlert size={20} aria-hidden class="shrink-0" />
                      <div>
                        <p class="text-subheading">Override active</p>
                        <p class="text-secondary text-text">
                          Both sources can run at once until you clear it.
                        </p>
                      </div>
                    </div>
                    <Button
                      block
                      variant={ButtonVariant.Ghost}
                      disabled={!online}
                      onClick={() => void clearBoth()}
                    >
                      Clear override
                    </Button>
                  </div>
                ) : (
                  <HoldButton
                    tone={HoldTone.Amber}
                    hint="Temporary. Press and hold for 3 seconds. A warning shows on every page until you clear it."
                    label="Hold to run both at once"
                    onComplete={() => void runBoth()}
                    alternative={{
                      label: 'Run both at once',
                      onActivate: () => setConfirmingOverride(true),
                    }}
                  />
                )}
              </div>
            ) : null}
            {settings?.dualSource ? (
              <p class="flex items-start gap-2 py-4 text-secondary text-text-muted">
                <Info size={18} aria-hidden class="mt-0.5 shrink-0" />
                <span>
                  Zones can be limited to one source, for example{' '}
                  {first?.name ?? 'the first source'} only. Set this per zone.
                </span>
              </p>
            ) : null}
          </SettingsSection>
        </div>
      </div>

      <MostZonesSheet open={choosing === 'zones'} onClose={() => setChoosing(undefined)} />
      <ReminderSheet open={choosing === 'reminder'} onClose={() => setChoosing(undefined)} />
      <HoldConfirmDialog
        danger
        open={confirmingDualOff}
        onClose={() => setConfirmingDualOff(false)}
        onConfirm={() => void setDualSource(false)}
        title={`Stop using ${second?.name ?? 'the second source'}?`}
        warning="This is destructive and cannot be undone. Turning the second source back on will not restore any of this."
        keepLabel="Keep two sources"
        holdLabel={`Hold to stop using ${second?.name ?? 'it'}`}
        alternativeLabel={`Stop using ${second?.name ?? 'it'}`}
      >
        {first && second
          ? dualOffText(
              dualOffImpact(store.zones.data.value ?? [], store.schedules.data.value ?? []),
              first,
              second,
            )
          : 'Everything will use the first source instead.'}
      </HoldConfirmDialog>
      <OneAtATimeOffDialog
        open={confirmingOneAtATimeOff}
        onClose={() => setConfirmingOneAtATimeOff(false)}
        onConfirm={() => void setOneAtATime(false)}
        first={first?.name ?? 'the first source'}
        second={second?.name ?? 'the second source'}
      />
      <Dialog
        open={confirmingOverride}
        onClose={() => setConfirmingOverride(false)}
        title="Run both sources at once?"
        actions={
          <>
            <Button block disabled={!online} onClick={() => void runBoth()}>
              Run both at once
            </Button>
            <Button
              block
              variant={ButtonVariant.Ghost}
              onClick={() => setConfirmingOverride(false)}
            >
              Cancel
            </Button>
          </>
        }
      >
        <p>
          Both sources will be allowed to run together until you clear it. Only do this if your
          pipes are set up for it.
        </p>
      </Dialog>
    </>
  );
}
