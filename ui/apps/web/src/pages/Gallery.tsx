// SPDX-License-Identifier: MIT
import { useState } from 'preact/hooks';
import { RunResult } from '@irrigation/api';
import {
  Banner,
  BannerKind,
  Button,
  ButtonVariant,
  DatePickerSheet,
  Dialog,
  DurationPicker,
  HoldButton,
  Notice,
  NoticeTone,
  RangeButton,
  SegmentedSwitch,
  Sheet,
  SourceChip,
  SourceSlider,
  StatusBadge,
  TimePickerSheet,
  ZoneFigure,
  ZoneRow,
} from '@irrigation/components';
import { Square, Trash2 } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { PageHeader } from '../layout/PageHeader';

function Section({ title, children }: { title: string; children: ComponentChildren }) {
  return (
    <section class="mb-3 rounded-lg border border-edge bg-glass p-4">
      <h2 class="mb-3 text-overline text-text-muted uppercase">{title}</h2>
      <div class="flex flex-col gap-3">{children}</div>
    </section>
  );
}

/** Development only (#/components): every shared component in each of its states. */
export function Gallery() {
  const [view, setView] = useState('zones');
  const [metric, setMetric] = useState('litres');
  const [range, setRange] = useState('last7');
  const [holdResult, setHoldResult] = useState('Not run yet');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [atOnce, setAtOnce] = useState('3');
  const [outcome, setOutcome] = useState('Nothing chosen yet');
  const [duration, setDuration] = useState(900);
  const [pickTime, setPickTime] = useState(false);
  const [pickDate, setPickDate] = useState(false);
  const [pickedTime, setPickedTime] = useState('18:30');
  const [pickedDate, setPickedDate] = useState('2026-12-12');
  const [water, setWater] = useState<1 | 2>(1);
  const [waterFree, setWaterFree] = useState<1 | 2>(1);

  return (
    <>
      <PageHeader title="Components" />

      <Section title="Button">
        <div class="flex flex-wrap gap-3">
          <Button>Save schedule</Button>
          <Button variant={ButtonVariant.Start}>Start 15 min</Button>
          <Button variant={ButtonVariant.Ghost}>Keep zone</Button>
          <Button variant={ButtonVariant.Remove} icon={Trash2}>
            Remove zone
          </Button>
          <Button variant={ButtonVariant.Stop} icon={Square}>
            Stop all
          </Button>
          <Button disabled>Unavailable</Button>
        </div>
        <Button block>Full width</Button>
      </Section>

      <Section title="Segmented switch">
        <SegmentedSwitch
          label="History view"
          value={view}
          onChange={setView}
          options={[
            { value: 'zones', label: 'Zones' },
            { value: 'runs', label: 'Runs' },
          ]}
        />
        <SegmentedSwitch
          label="Unit"
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'litres', label: 'Litres' },
            { value: 'minutes', label: 'Minutes' },
            { value: 'runs', label: 'Runs' },
          ]}
        />
      </Section>

      <Section title="Status badge">
        <div class="flex flex-wrap gap-x-5 gap-y-2">
          {Object.values(RunResult).map((result) => (
            <StatusBadge result={result} />
          ))}
        </div>
      </Section>

      <Section title="Source chip">
        <div class="flex items-center gap-3 text-body">
          <SourceChip sourceId={1} name="Mains" colour="#9dd3ff" />
          Mains
          <SourceChip sourceId={2} name="Recycled" colour="#d4f26b" />
          Recycled
        </div>
      </Section>

      <Section title="Zone row">
        <div class="rounded-lg border border-edge bg-glass">
          <ZoneRow
            output={1}
            name="Front lawn left"
            caption="20 min, Recycled"
            onClick={() => {}}
            trailing={<SourceChip sourceId={2} name="Recycled" colour="#d4f26b" />}
          />
          <ZoneRow
            output={11}
            name="Back lawn B"
            caption="06:00, Morning beds"
            trailing={<StatusBadge result={RunResult.Completed} />}
          />
          <ZoneRow
            output={32}
            name="A zone with a very long name that has to be cut short"
            caption="Shared between zones"
            trailing={<ZoneFigure value="2,100 L" note="estimate" />}
          />
        </div>
      </Section>

      <Section title="Range button">
        <RangeButton
          title="Show water for"
          value={range}
          onChange={setRange}
          groups={[
            {
              title: 'Recent days',
              hint: 'Runs are kept for 30 days',
              options: [
                { value: 'last7', label: 'Last 7 days', description: 'Each day, with every run' },
                { value: 'last30', label: 'Last 30 days', description: 'Each day, with every run' },
              ],
            },
            {
              title: 'Totals',
              hint: 'Kept for good',
              options: [
                {
                  value: 'month',
                  label: 'Month on month',
                  description: 'A column per month, totals only',
                },
                {
                  value: 'year',
                  label: 'Year on year',
                  description: 'A column per year, totals only',
                },
              ],
            },
          ]}
        />
      </Section>

      <Section title="Hold button">
        <HoldButton
          label="Hold to run both at once"
          onComplete={() => setHoldResult('Held for 3 seconds')}
          alternative={{
            label: 'Run both at once without holding',
            onActivate: () => setHoldResult('Used the alternative action'),
          }}
        />
        <p class="text-secondary text-text-muted">Result: {holdResult}</p>
      </Section>

      <Section title="Dialog and sheet">
        <div class="flex flex-wrap gap-3">
          <Button variant={ButtonVariant.Ghost} onClick={() => setDialogOpen(true)}>
            Open dialog
          </Button>
          <Button variant={ButtonVariant.Ghost} onClick={() => setSheetOpen(true)}>
            Open sheet
          </Button>
        </div>
        <p class="text-secondary text-text-muted">Result: {outcome}</p>
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title="Delete Front lawns?"
          actions={
            <>
              <Button
                variant={ButtonVariant.Remove}
                icon={Trash2}
                block
                onClick={() => {
                  setOutcome('Deleted');
                  setDialogOpen(false);
                }}
              >
                Delete schedule
              </Button>
              <Button
                variant={ButtonVariant.Ghost}
                block
                onClick={() => {
                  setOutcome('Kept');
                  setDialogOpen(false);
                }}
              >
                Keep it
              </Button>
            </>
          }
        >
          This removes the schedule and its 18:30 runs. Your zones and their settings are not
          affected. This can not be undone.
        </Dialog>
        <Sheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title="Most zones at once"
          footer={
            <Button
              block
              onClick={() => {
                setOutcome(`Saved ${atOnce}`);
                setSheetOpen(false);
              }}
            >
              Save
            </Button>
          }
        >
          <SegmentedSwitch
            label="Most zones at once"
            value={atOnce}
            onChange={setAtOnce}
            options={['1', '2', '3', '4'].map((n) => ({ value: n, label: n }))}
          />
          <p class="mt-3 text-secondary text-text-muted">
            Up to 14, the zones you have set up. Schedules and the dashboard stop at this number.
          </p>
        </Sheet>
      </Section>

      <Section title="Time and date pickers">
        <p class="text-secondary text-text-muted">
          Chosen: {pickedDate} at {pickedTime}
        </p>
        <Button variant={ButtonVariant.Ghost} onClick={() => setPickTime(true)}>
          Choose a time
        </Button>
        <Button variant={ButtonVariant.Ghost} onClick={() => setPickDate(true)}>
          Choose a date
        </Button>
        <TimePickerSheet
          open={pickTime}
          onClose={() => setPickTime(false)}
          title="Start time"
          value={pickedTime}
          minuteStep={5}
          onConfirm={setPickedTime}
        />
        <DatePickerSheet
          open={pickDate}
          onClose={() => setPickDate(false)}
          value={pickedDate}
          today="2026-12-08"
          onConfirm={setPickedDate}
        />
      </Section>

      <Section title="Duration picker">
        <DurationPicker
          valueSec={duration}
          onChange={setDuration}
          maxSec={3600}
          doneAt="Done at 18:35"
        />
      </Section>

      <Section title="Source slider, free choice">
        <SourceSlider
          value={waterFree}
          onChange={setWaterFree}
          choices={[
            { id: 1, name: 'Mains', colour: '#9dd3ff', icon: 'Droplet', detail: 'Valve closed' },
            {
              id: 2,
              name: 'Recycled',
              colour: '#d4f26b',
              icon: 'CloudRain',
              detail: 'Open, in use',
            },
          ]}
        />
        <p class="text-secondary text-text-muted">
          A zone that accepts either source. Tap a side or drag the thumb.
        </p>
      </Section>

      <Section title="Source slider, Recycled locked">
        <SourceSlider
          value={water}
          onChange={setWater}
          locked={water === 2 ? [] : [2]}
          bypassed={water === 2}
          unlockedNote={water === 2 ? 'Bypass on, one start only' : undefined}
          choices={[
            { id: 1, name: 'Mains', colour: '#9dd3ff', icon: 'Droplet', detail: 'Valve closed' },
            {
              id: 2,
              name: 'Recycled',
              colour: '#d4f26b',
              icon: 'CloudRain',
              detail: 'Open, in use',
            },
          ]}
        />
        <p class="text-secondary text-text-muted">
          A Mains only zone. The thumb cannot be dragged into the striped area. Press and hold the
          stripes for 3 seconds to allow Recycled once. Going back to Mains is free.
        </p>
      </Section>

      <Section title="Notice">
        <Notice tone={NoticeTone.Warning} action={{ label: 'Cancel', onClick: () => {} }}>
          Recycled water is allowed on any zone for the next start only. Disarms in 42 s.
        </Notice>
        <Notice tone={NoticeTone.Error}>
          Start rejected. Recycled water is not allowed on zone 4.
        </Notice>
        <Notice tone={NoticeTone.Error} action={{ label: 'Clear fault', onClick: () => {} }}>
          An output fault keeps coming back, so the controller has stopped.
        </Notice>
        <Notice tone={NoticeTone.Info}>The next schedule starts in 15 minutes.</Notice>
      </Section>

      <Section title="Banner">
        <div class="-mx-4 flex flex-col gap-3">
          <Banner kind={BannerKind.Offline} message="Cannot reach the controller. Trying again." />
          <Banner
            kind={BannerKind.Override}
            message="Override on: both sources can run at once."
            action={{ label: 'Clear', onClick: () => {} }}
          />
        </div>
      </Section>
    </>
  );
}
