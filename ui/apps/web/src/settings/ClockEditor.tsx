// SPDX-License-Identifier: MIT
import { CalendarDays, Clock } from 'lucide-preact';
import { useState } from 'preact/hooks';
import {
  Button,
  ButtonSize,
  ButtonVariant,
  DatePickerSheet,
  TimePickerSheet,
  fullDateLabel,
} from '@irrigation/components';
import { clockFields } from './controllerModel';

/**
 * A date and time as a card: the time large with Change time, the date with Change date, and a
 * button to take this device's own time. The two pickers are the ones the schedules use. It holds no
 * state of its own, so the sheet that sets the clock and the setup's time step share it.
 */
export function ClockEditor({
  date,
  time,
  posix,
  today,
  onChange,
}: {
  /** "YYYY-MM-DD" and "HH:MM", as the controller's clock reads them in its time zone. */
  date: string;
  time: string;
  /** The controller's time zone, so this device's time is shown as the controller will read it. */
  posix: string;
  /** Today in the controller's time zone, which the date picker marks. */
  today: string;
  onChange: (next: { date: string; time: string }) => void;
}) {
  const [picking, setPicking] = useState<'Time' | 'Date' | undefined>();
  const year = Number(date.slice(0, 4)) || new Date().getUTCFullYear();

  function useDeviceTime(): void {
    onChange(clockFields(Math.floor(Date.now() / 1000), posix));
  }

  return (
    <>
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

      <TimePickerSheet
        open={picking === 'Time'}
        onClose={() => setPicking(undefined)}
        title="Time"
        value={time}
        onConfirm={(next) => onChange({ date, time: next })}
      />
      <DatePickerSheet
        open={picking === 'Date'}
        onClose={() => setPicking(undefined)}
        value={date}
        today={today}
        years={{ from: 2020, to: Math.max(2035, year) }}
        min="2020-01-01"
        max="2099-12-31"
        onConfirm={(next) => onChange({ date: next, time })}
      />
    </>
  );
}
