// SPDX-License-Identifier: MIT
import { useState } from 'preact/hooks';
import { Button, Notice, NoticeTone, Sheet } from '@irrigation/components';
import { controller } from '../lib/controller';
import { store } from '../store';
import { ClockEditor } from './ClockEditor';
import { clockFields, momentFromFields } from './controllerModel';
import { describeError } from './model';

/**
 * Set the controller's date and time by hand, for a site with no network time. The date and time
 * are as the controller's own clock reads, in its time zone. The time and the date each open the
 * same pickers the schedules use.
 */
export function SetTimeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Set the time">
      {open ? <SetTimeForm onDone={onClose} /> : null}
    </Sheet>
  );
}

function SetTimeForm({ onDone }: { onDone: () => void }) {
  const posix = store.controllerInfo.data.value?.timeZone.posix ?? 'UTC0';
  const start = clockFields(store.nowSec.value, posix);
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState(start.time);
  const [problem, setProblem] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const moment = momentFromFields(date, time, posix);

  async function save(): Promise<void> {
    if (moment === undefined) return;
    setBusy(true);
    try {
      store.clock.set(await controller.setClock(moment));
      onDone();
    } catch (error) {
      setProblem(describeError(error));
      setBusy(false);
    }
  }

  return (
    <div class="flex flex-col gap-4">
      <p class="text-body text-text-muted">
        Schedules run on this clock, so set it as exactly as you can. Network time takes over again
        if it comes back.
      </p>
      <ClockEditor
        date={date}
        time={time}
        posix={posix}
        today={start.date}
        onChange={(next) => {
          setDate(next.date);
          setTime(next.time);
        }}
      />
      {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
      <Button
        block
        disabled={busy || !store.online.value || moment === undefined}
        onClick={() => void save()}
      >
        Save
      </Button>
    </div>
  );
}
