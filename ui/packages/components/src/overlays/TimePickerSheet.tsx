// SPDX-License-Identifier: MIT
import { useState } from 'preact/hooks';
import { Button } from '../buttons/Button';
import { Sheet } from './Sheet';
import { WHEEL_ROWS_SHOWN, WHEEL_ROW_PX, WheelPicker } from '../inputs/WheelPicker';

export type TimePickerSheetProps = {
  open: boolean;
  onClose: () => void;
  /** For example "Start time". */
  title: string;
  /** The time to start from, "HH:MM". */
  value: string;
  /** Minutes go in steps of this many. Default 1. */
  minuteStep?: number;
  /** Called with "HH:MM" when the person confirms. */
  onConfirm: (time: string) => void;
};

const two = (n: number): string => String(n).padStart(2, '0');

/** Choose a time of day with two wheels, hours and minutes, and confirm it with one button. */
export function TimePickerSheet({
  open,
  onClose,
  title,
  value,
  minuteStep = 1,
  onConfirm,
}: TimePickerSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {open ? (
        <TimeWheels
          value={value}
          minuteStep={minuteStep}
          onConfirm={(time) => {
            onConfirm(time);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}

function TimeWheels({
  value,
  minuteStep,
  onConfirm,
}: {
  value: string;
  minuteStep: number;
  onConfirm: (time: string) => void;
}) {
  const [h, m] = value.split(':').map(Number) as [number, number];
  const [hour, setHour] = useState(Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 0);
  const [minute, setMinute] = useState(
    Number.isFinite(m) ? Math.floor(Math.min(59, Math.max(0, m)) / minuteStep) * minuteStep : 0,
  );
  const hours = Array.from({ length: 24 }, (_, i) => ({ value: i, label: two(i) }));
  const minutes = Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => ({
    value: i * minuteStep,
    label: two(i * minuteStep),
  }));
  const bandTop = ((WHEEL_ROWS_SHOWN - 1) / 2) * WHEEL_ROW_PX;

  return (
    <>
      <div class="relative">
        {/* One band holds both wheels, so the time reads as one thing. It lets every tap through. */}
        <div
          aria-hidden
          class="pointer-events-none absolute inset-x-0 rounded-md border border-edge bg-glass"
          style={{ top: `${bandTop}px`, height: `${WHEEL_ROW_PX}px` }}
        />
        <div class="grid grid-cols-2 gap-4">
          <WheelPicker label="Hours" value={hour} onChange={setHour} options={hours} band={false} />
          <WheelPicker
            label="Minutes"
            value={minute}
            onChange={setMinute}
            options={minutes}
            band={false}
          />
        </div>
        <span
          aria-hidden
          class="pointer-events-none absolute inset-x-0 flex items-center justify-center text-title"
          style={{ top: `${bandTop}px`, height: `${WHEEL_ROW_PX}px` }}
        >
          :
        </span>
      </div>
      <p class="mt-3 mb-4 text-center text-secondary text-text-muted">
        {minuteStep > 1
          ? `Swipe a column. Minutes go in steps of ${minuteStep}.`
          : 'Swipe a column.'}
      </p>
      <Button block onClick={() => onConfirm(`${two(hour)}:${two(minute)}`)}>
        Set {two(hour)}:{two(minute)}
      </Button>
    </>
  );
}
