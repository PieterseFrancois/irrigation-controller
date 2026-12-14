// SPDX-License-Identifier: MIT
import { useState } from 'preact/hooks';
import { Button, Notice, NoticeTone, Sheet } from '@irrigation/components';
import { controller } from '../lib/controller';
import { store } from '../store';
import { describeError } from './model';
import { TimeZonePicker } from './TimeZonePicker';
import { TIME_ZONES, type TimeZoneChoice } from './timeZones';

/**
 * Choose the controller's time zone. Schedules run on the controller's clock, so changing it
 * changes when they run in real time, and the sheet says so.
 */
export function TimeZoneSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Controller time zone">
      {open ? <TimeZoneForm onDone={onClose} /> : null}
    </Sheet>
  );
}

function TimeZoneForm({ onDone }: { onDone: () => void }) {
  const current = store.controllerInfo.data.value?.timeZone;
  const [chosen, setChosen] = useState<string | undefined>(current?.name);
  const [problem, setProblem] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function save(zone: TimeZoneChoice): Promise<void> {
    setBusy(true);
    try {
      store.controllerInfo.set(
        await controller.setTimeZone({ name: zone.name, posix: zone.posix }),
      );
      onDone();
    } catch (error) {
      setProblem(describeError(error));
      setBusy(false);
    }
  }

  const chosenZone = TIME_ZONES.find((z) => z.name === chosen);

  return (
    <>
      <p class="mb-3 text-body text-text-muted">
        Schedules run on the controller&apos;s clock, so changing this changes when they run.
      </p>
      <TimeZonePicker value={chosen} onChange={setChosen} nowSec={store.nowSec.value} />
      <div class="mt-4 flex flex-col gap-3">
        {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
        <Button
          block
          disabled={busy || !store.online.value || !chosenZone || chosen === current?.name}
          onClick={() => chosenZone && void save(chosenZone)}
        >
          Save
        </Button>
      </div>
    </>
  );
}
