// SPDX-License-Identifier: MIT
import { Droplet, Hash, Layers } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import type { OutputInfo, Source, SourceId } from '@irrigation/api';
import { OutputUse, SourceSwitching } from '@irrigation/api';
import {
  Button,
  ColourPicker,
  IconPicker,
  NameField,
  Notice,
  NoticeTone,
  SegmentedSwitch,
  SettingsRow,
  SettingsSection,
  Sheet,
  SOURCE_ICON_NAMES,
  SourceIcon,
  Toggle,
  WheelPicker,
  type TakenBy,
} from '@irrigation/components';
import { controller } from '../lib/controller';
import { features } from '../lib/features';
import { settingsPath } from '../lib/settingsRoute';
import { store } from '../store';
import { changeSource } from './changes';
import { ChooseOutputSheet } from './ChooseOutputSheet';
import { colourTakenBy, iconTakenBy, SOURCE_COLOURS, sourceOrdinal } from './sourceModel';
import { nameProblem } from './zoneModel';

/**
 * The settings of one water source. Every change is saved as soon as it is made, so there is no
 * Save button. The wiring (Automatic or Manual, and the output) cannot change while a zone is
 * running on the source, because its valve is in use.
 */
export function SourcePage({ id }: { id: SourceId }) {
  const sources = store.sources.data.value;
  const source = sources?.find((s) => s.id === id);
  const settings = store.settings.data.value;
  // The second source does not exist while dual source is off, so there is nothing to show. Go
  // back to Settings, replacing this address so the back button does not return here.
  const missing = id === 2 && settings !== undefined && !settings.dualSource;
  useEffect(() => {
    if (missing) window.location.replace(settingsPath.home);
  }, [missing]);
  if (!source || missing || settings === undefined) return null;
  return <SourceForm source={source} sources={sources ?? []} />;
}

function SourceForm({ source, sources }: { source: Source; sources: Source[] }) {
  const [problem, setProblem] = useState<string | undefined>();
  const [choosingOutput, setChoosingOutput] = useState(false);
  const [choosingLimit, setChoosingLimit] = useState(false);

  const online = store.online.value;
  const outputs = store.outputs.data.value ?? [];
  const maxLength = store.limits.data.value?.nameMaxLength ?? 24;
  const cap = store.settings.data.value?.maxZonesAtOnce ?? 1;
  const inUse = (store.running.data.value ?? []).some((r) => r.sourceId === source.id);
  const automatic = source.switching === SourceSwitching.Automatic;

  const iconTaken: TakenBy = {};
  for (const name of SOURCE_ICON_NAMES) {
    const by = iconTakenBy(sources, source.id, name);
    if (by) iconTaken[name] = by.name;
  }
  const colourTaken: TakenBy = {};
  for (const { value } of SOURCE_COLOURS) {
    const by = colourTakenBy(sources, source.id, value);
    if (by) colourTaken[value] = by.name;
  }

  async function save(patch: Parameters<typeof changeSource>[2]): Promise<void> {
    setProblem(undefined);
    setProblem(
      await changeSource(
        { controller, sources: store.sources, outputs: store.outputs },
        source.id,
        patch,
      ),
    );
  }

  // This source's own output is free to choose again, so the wheel can start on it.
  const outputChoices: OutputInfo[] = outputs.map((o) =>
    o.use === OutputUse.Source && o.output === source.output ? { ...o, use: OutputUse.Free } : o,
  );

  return (
    <>
      {problem ? (
        <div class="mb-4">
          <Notice tone={NoticeTone.Error}>{problem}</Notice>
        </div>
      ) : null}
      <div class="md:landscape:grid md:landscape:grid-cols-2 md:landscape:items-start md:landscape:gap-x-6">
        <SettingsSection label={sourceOrdinal(source.id)}>
          <div class="py-4">
            <NameField
              label="Name"
              value={source.name}
              onChange={(name) => void save({ name })}
              validate={(text) => nameProblem(text, maxLength)}
              disabled={!online}
            />
          </div>
          <div class="py-4">
            <p class="mb-2 text-overline text-text-muted uppercase">Icon</p>
            <IconPicker
              value={source.icon}
              onChange={(icon) => void save({ icon })}
              taken={iconTaken}
            />
          </div>
          <div class="py-4">
            <p class="mb-2 text-overline text-text-muted uppercase">Colour</p>
            <ColourPicker
              colours={SOURCE_COLOURS}
              value={source.colour}
              onChange={(colour) => void save({ colour })}
              taken={colourTaken}
            />
          </div>
          <div class="flex items-center justify-between gap-3 py-4">
            <span class="text-secondary text-text-muted">Preview</span>
            <span
              class="inline-flex items-center gap-2 text-subheading"
              style={{ color: source.colour }}
            >
              <SourceIcon name={source.icon} size={20} />
              {source.name} open
            </span>
          </div>
        </SettingsSection>

        <div>
          <SettingsSection label="Who switches it?">
            <div class="py-4">
              <SegmentedSwitch
                label="Who switches this source"
                fill
                value={source.switching}
                onChange={(value) => {
                  if (value === source.switching || inUse || !online) return;
                  if (value === SourceSwitching.Manual) void save({ switching: value });
                  else setChoosingOutput(true);
                }}
                options={[
                  { value: SourceSwitching.Automatic, label: 'Automatic' },
                  { value: SourceSwitching.Manual, label: 'Manual' },
                ]}
              />
              <p class="mt-3 text-secondary text-text-muted">
                {automatic
                  ? 'The controller opens and closes this source with an output, before the first zone starts and after the last one stops.'
                  : 'You open and close this supply yourself, for example with a tap. It does not use an output or a zone number. The controller cannot switch it, but it still holds back zones of the other source while a zone on this one is running, to prevent mistakes.'}
              </p>
              {inUse ? (
                <p class="mt-2 text-secondary text-warning">
                  A zone is running on {source.name}, so this cannot change until it stops.
                </p>
              ) : null}
            </div>
            {automatic ? (
              <SettingsRow
                icon={Hash}
                title="Output"
                subtitle="Which output switches this source"
                value={source.output}
                onClick={() => setChoosingOutput(true)}
                disabled={inUse || !online}
              />
            ) : null}
          </SettingsSection>

          <SettingsSection label="Water">
            <SettingsRow
              icon={Droplet}
              title="Flow meter"
              subtitle={
                features.flowMeter
                  ? 'Optional. Measures the water this source uses'
                  : 'Not yet supported by the controller'
              }
              disabled={!features.flowMeter}
              control={
                <Toggle
                  label="Flow meter"
                  checked={features.flowMeter && source.flowMeter}
                  onChange={(flowMeter) => void save({ flowMeter })}
                  disabled={!features.flowMeter || !online}
                />
              }
            />
            <SettingsRow
              icon={Layers}
              title="Zones at once"
              subtitle="Most zones that can run on this source together"
              value={source.maxZonesAtOnce ?? 'No limit'}
              onClick={() => setChoosingLimit(true)}
              disabled={!online}
            />
          </SettingsSection>
        </div>
      </div>

      <ChooseOutputSheet
        open={choosingOutput}
        onClose={() => setChoosingOutput(false)}
        outputs={outputChoices}
        current={source.output}
        onChoose={(output) =>
          void save(automatic ? { output } : { switching: SourceSwitching.Automatic, output })
        }
      />
      <LimitSheet
        open={choosingLimit}
        onClose={() => setChoosingLimit(false)}
        current={source.maxZonesAtOnce}
        cap={cap}
        onChoose={(maxZonesAtOnce) => void save({ maxZonesAtOnce })}
      />
    </>
  );
}

/** Choose how many zones may run together on one source, or no limit beyond the overall one. */
function LimitSheet({
  open,
  onClose,
  current,
  cap,
  onChoose,
}: {
  open: boolean;
  onClose: () => void;
  current: number | undefined;
  cap: number;
  onChoose: (limit: number | null) => void;
}) {
  const [value, setValue] = useState(current ?? 0);
  return (
    <Sheet open={open} onClose={onClose} title="Zones at once on this source">
      {open ? (
        <>
          <WheelPicker
            label="Zones at once"
            value={value}
            onChange={setValue}
            options={[
              { value: 0, label: 'No limit' },
              ...Array.from({ length: cap }, (_, i) => ({ value: i + 1, label: String(i + 1) })),
            ]}
          />
          <p class="mt-3 text-center text-secondary text-text-muted">
            The overall limit of {cap} still applies.
          </p>
          <div class="mt-4">
            <Button
              block
              onClick={() => {
                onChoose(value === 0 ? null : value);
                onClose();
              }}
            >
              {value === 0 ? 'Use no limit' : `Allow ${value} at once`}
            </Button>
          </div>
        </>
      ) : null}
    </Sheet>
  );
}
