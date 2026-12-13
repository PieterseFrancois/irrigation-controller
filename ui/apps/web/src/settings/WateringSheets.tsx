// SPDX-License-Identifier: MIT
import { useState } from 'preact/hooks';
import type { Settings } from '@irrigation/api';
import { Button, ChoiceList, Notice, NoticeTone, Sheet, WheelPicker } from '@irrigation/components';
import { controller } from '../lib/controller';
import { store } from '../store';
import { changeSettings } from './changes';
import { REMINDER_OPTIONS, zonesAtOnceChoice, type ReminderMinutes } from './wateringModel';

type SaveFn = (patch: Partial<Omit<Settings, 'rev'>>) => Promise<string | undefined>;

/** Saves a settings change with the revision this browser last saw. Returns what went wrong. */
const save: SaveFn = (patch) => changeSettings({ controller, settings: store.settings }, patch);

/** A Save button with its problem line, shared by the two sheets. */
function SaveBar({
  disabled,
  problem,
  onSave,
}: {
  disabled: boolean;
  problem: string | undefined;
  onSave: () => void;
}) {
  return (
    <div class="flex flex-col gap-3">
      {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
      <Button block disabled={disabled} onClick={onSave}>
        Save
      </Button>
    </div>
  );
}

/** Choose the most zones that may water at once, across every schedule and manual start. */
export function MostZonesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Most zones at once">
      {open ? <MostZonesForm onDone={onClose} /> : null}
    </Sheet>
  );
}

function MostZonesForm({ onDone }: { onDone: () => void }) {
  const settings = store.settings.data.value;
  const limits = store.limits.data.value;
  const [problem, setProblem] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const choice = zonesAtOnceChoice(limits ?? { maxValvesEnergised: 6 });
  const [value, setValue] = useState(Math.min(settings?.maxZonesAtOnce ?? 1, choice.max));
  if (!settings) return null;

  async function onSave(): Promise<void> {
    setBusy(true);
    const result = await save({ maxZonesAtOnce: value });
    setBusy(false);
    if (result) setProblem(result);
    else onDone();
  }

  return (
    <>
      <WheelPicker
        label="Most zones at once"
        value={value}
        onChange={setValue}
        options={Array.from({ length: choice.max }, (_, i) => ({
          value: i + 1,
          label: String(i + 1),
        }))}
      />
      <p class="mt-3 mb-4 text-center text-secondary text-text-muted">{choice.help}</p>
      <SaveBar
        disabled={busy || !store.online.value || value === settings.maxZonesAtOnce}
        problem={problem}
        onSave={() => void onSave()}
      />
    </>
  );
}

/** Choose how long before a schedule starts the dashboard shows it. */
export function ReminderSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Next run reminder">
      {open ? <ReminderForm onDone={onClose} /> : null}
    </Sheet>
  );
}

function ReminderForm({ onDone }: { onDone: () => void }) {
  const settings = store.settings.data.value;
  const [value, setValue] = useState<ReminderMinutes>(settings?.nextRunReminderMin ?? 15);
  const [problem, setProblem] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  if (!settings) return null;

  async function onSave(): Promise<void> {
    setBusy(true);
    const result = await save({ nextRunReminderMin: value });
    setBusy(false);
    if (result) setProblem(result);
    else onDone();
  }

  return (
    <>
      <p class="mb-2 text-body text-text-muted">
        Show the next schedule on the dashboard this long before it starts.
      </p>
      <ChoiceList
        label="Next run reminder"
        options={REMINDER_OPTIONS}
        value={value}
        onChange={setValue}
      />
      <div class="mt-4">
        <SaveBar
          disabled={busy || !store.online.value || value === settings.nextRunReminderMin}
          problem={problem}
          onSave={() => void onSave()}
        />
      </div>
    </>
  );
}
