// SPDX-License-Identifier: MIT
import { CalendarDays, Clock } from 'lucide-preact';
import { useState } from 'preact/hooks';
import {
  Button,
  ButtonSize,
  ButtonVariant,
  DatePickerSheet,
  Notice,
  NoticeTone,
  Sheet,
  TimePickerSheet,
  fullDateLabel,
} from '@irrigation/components';
import { controller } from '../lib/controller';
import { store } from '../store';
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
  const [picking, setPicking] = useState<'Time' | 'Date' | undefined>();
  const [problem, setProblem] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const moment = momentFromFields(date, time, posix);
  const year = Number(date.slice(0, 4)) || new Date().getUTCFullYear();

  /** This device's own clock, shown on the controller's clock, so a different zone does no harm. */
  function useDeviceTime(): void {
    const device = clockFields(Math.floor(Date.now() / 1000), posix);
    setDate(device.date);
    setTime(device.time);
  }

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

      <div class="divide-y divide-edge rounded-lg border border-edge bg-glass px-4">
        <div class="flex items-center justify-between gap-3 py-3">
          <div>
            <p class="text-secondary text-text-muted">Time</p>
            <p class="text-display tabular">{time}</p>
          </div>
          <Button
            variant={ButtonVariant.Ghost}
            size={ButtonSize.Slim}
            icon={Clock}
            onClick={() => setPicking('Time')}
          >
            Change time
          </Button>
        </div>
        <div class="flex items-center justify-between gap-3 py-3">
          <div class="min-w-0">
            <p class="text-secondary text-text-muted">Date</p>
            <p class="text-subheading">{fullDateLabel(date) || 'Choose a date'}</p>
          </div>
          <Button
            variant={ButtonVariant.Ghost}
            size={ButtonSize.Slim}
            icon={CalendarDays}
            onClick={() => setPicking('Date')}
          >
            Change date
          </Button>
        </div>
      </div>

      <Button block variant={ButtonVariant.Ghost} onClick={useDeviceTime}>
        Use this device&apos;s time
      </Button>
      {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
      <Button
        block
        disabled={busy || !store.online.value || moment === undefined}
        onClick={() => void save()}
      >
        Save
      </Button>

      <TimePickerSheet
        open={picking === 'Time'}
        onClose={() => setPicking(undefined)}
        title="Time"
        value={time}
        onConfirm={setTime}
      />
      <DatePickerSheet
        open={picking === 'Date'}
        onClose={() => setPicking(undefined)}
        value={date}
        today={start.date}
        years={{ from: 2020, to: Math.max(2035, year) }}
        min="2020-01-01"
        max="2099-12-31"
        onConfirm={setDate}
      />
    </div>
  );
}
