// SPDX-License-Identifier: MIT
import { ChevronRight, Info, Lock } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import type { MonthDay, Zone } from '@irrigation/api';
import {
  Button,
  ButtonVariant,
  DurationPicker,
  Sheet,
  WHEEL_ROWS_SHOWN,
  WHEEL_ROW_PX,
  WheelPicker,
  daysInMonth,
  monthName,
  monthShortName,
} from '@irrigation/components';
import { formatDuration } from '../dashboard/model';
import { monthDayLabel } from './scheduleModel';
import { zoneAllowedOn } from './scheduleDraft';

/** How long one zone runs: minus and plus, with quick choices, and one button to set it. */
export function ZoneTimeSheet({
  open,
  onClose,
  zone,
  sourceName,
  durationSec,
  maxSec,
  onSet,
  onRemove,
}: {
  open: boolean;
  onClose: () => void;
  zone: Zone | undefined;
  /** Left out with one source. */
  sourceName?: string;
  durationSec: number;
  maxSec: number;
  onSet: (sec: number) => void;
  onRemove: () => void;
}) {
  const [sec, setSec] = useState(durationSec);
  useEffect(() => {
    if (open) setSec(durationSec);
  }, [open, durationSec]);
  return (
    <Sheet
      open={open && zone !== undefined}
      onClose={onClose}
      title="How long?"
      subtitle={zone ? (sourceName ? `${zone.name}, ${sourceName}` : zone.name) : undefined}
    >
      <div class="flex flex-col gap-4">
        <DurationPicker valueSec={sec} onChange={setSec} maxSec={maxSec} />
        <Button
          block
          onClick={() => {
            onSet(sec);
            onClose();
          }}
        >
          Set {formatDuration(sec)}
        </Button>
        <Button
          block
          variant={ButtonVariant.Remove}
          onClick={() => {
            onRemove();
            onClose();
          }}
        >
          Remove this zone
        </Button>
      </div>
    </Sheet>
  );
}

/**
 * Choose which zones are in the schedule. Zones already in it are ticked. A repeating schedule
 * cannot use a zone that may not have its water, so those are locked. A one-time run can, by
 * the bypass, and says so.
 */
export function AddZonesSheet({
  open,
  onClose,
  zones,
  chosenIds,
  sourceId,
  sourceName,
  otherSourceName,
  once,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  zones: Zone[];
  chosenIds: number[];
  sourceId: 1 | 2;
  sourceName: string;
  /** The name of the other source, for what a locked zone is limited to. Left out with one source. */
  otherSourceName?: string;
  once: boolean;
  onDone: (ids: number[]) => void;
}) {
  const [picked, setPicked] = useState<number[]>(chosenIds);
  useEffect(() => {
    if (open) setPicked(chosenIds);
  }, [open]);
  const sorted = [...zones].sort((a, b) => a.output - b.output);
  // A zone is locked in a repeating schedule when its water is not the source's. One already in
  // the schedule stays open, so it can be taken out.
  const locked = (z: Zone) => !once && !zoneAllowedOn(z, sourceId) && !chosenIds.includes(z.id);
  const anyLocked = sorted.some(locked);
  const added = picked.filter((id) => !chosenIds.includes(id)).length;

  return (
    <Sheet open={open} onClose={onClose} title="Add zones">
      <div class="flex flex-col gap-3">
        {anyLocked && otherSourceName ? (
          <p class="flex items-start gap-2 text-secondary text-text-muted">
            <Info size={16} aria-hidden class="mt-0.5 shrink-0" />
            {sourceName} water selected. {otherSourceName} only zones are locked. Switch the
            schedule to {otherSourceName}, or make it a one time run.
          </p>
        ) : null}
        <ul class="max-h-[50dvh] divide-y divide-edge overflow-y-auto">
          {sorted.map((z) => {
            const isLocked = locked(z);
            const checked = picked.includes(z.id);
            const bypass = once && !zoneAllowedOn(z, sourceId);
            return (
              <li key={z.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  disabled={isLocked}
                  onClick={() =>
                    setPicked(checked ? picked.filter((id) => id !== z.id) : [...picked, z.id])
                  }
                  class={`flex min-h-14 w-full items-center gap-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text ${
                    isLocked ? 'cursor-not-allowed text-text-muted' : 'cursor-pointer'
                  }`}
                >
                  <span
                    aria-hidden
                    class={`flex size-8 shrink-0 items-center justify-center rounded-md border ${
                      checked ? 'border-text bg-light-fill text-on-light' : 'border-edge'
                    }`}
                  >
                    {checked ? '✓' : ''}
                  </span>
                  <span class="w-6 text-subheading tabular">{z.output}</span>
                  <span class="min-w-0 flex-1 truncate text-subheading">{z.name}</span>
                  {isLocked ? (
                    <span class="flex shrink-0 items-center gap-1 text-secondary">
                      <Lock size={14} aria-hidden />
                      {otherSourceName ?? 'Other source'} only
                    </span>
                  ) : bypass ? (
                    <span class="shrink-0 text-secondary text-warning">For this run only</span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
        <Button
          block
          onClick={() => {
            onDone(picked);
            onClose();
          }}
        >
          {added > 0 ? `Add ${added} ${added === 1 ? 'zone' : 'zones'}` : 'Done'}
        </Button>
      </div>
    </Sheet>
  );
}

const DEFAULT_SEASON = { start: { month: 10, day: 1 }, end: { month: 3, day: 31 } };

/** A day and a month, as two wheels. No year, because a season repeats every year. */
function DayMonthSheet({
  open,
  onClose,
  title,
  value,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  value: MonthDay;
  onConfirm: (value: MonthDay) => void;
}) {
  const [month, setMonth] = useState(value.month);
  const [day, setDay] = useState(value.day);
  useEffect(() => {
    if (!open) return;
    setMonth(value.month);
    setDay(value.day);
  }, [open]);
  // Any year will do for the length of a month, and 2024 lets February have its 29th.
  const days = daysInMonth(2024, month);
  const shownDay = Math.min(day, days);
  const bandTop = ((WHEEL_ROWS_SHOWN - 1) / 2) * WHEEL_ROW_PX;
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {open ? (
        <>
          <div class="relative">
            <div
              aria-hidden
              class="pointer-events-none absolute inset-x-0 rounded-md border border-edge bg-glass"
              style={{ top: `${bandTop}px`, height: `${WHEEL_ROW_PX}px` }}
            />
            <div class="grid grid-cols-2 gap-4">
              <WheelPicker
                label="Day"
                value={shownDay}
                onChange={setDay}
                options={Array.from({ length: days }, (_, i) => ({
                  value: i + 1,
                  label: String(i + 1),
                }))}
                band={false}
              />
              <WheelPicker
                label="Month"
                value={month}
                onChange={setMonth}
                options={Array.from({ length: 12 }, (_, i) => ({
                  value: i + 1,
                  label: monthShortName(i + 1),
                }))}
                band={false}
              />
            </div>
          </div>
          <p class="mt-3 mb-4 text-center text-secondary text-text-muted">
            Repeats every year. Swipe a column.
          </p>
          <Button
            block
            onClick={() => {
              onConfirm({ month, day: shownDay });
              onClose();
            }}
          >
            Set {shownDay} {monthName(month)}
          </Button>
        </>
      ) : null}
    </Sheet>
  );
}

function SeasonRow({
  title,
  note,
  value,
  onClick,
}: {
  title: string;
  note: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      class="flex min-h-[64px] w-full cursor-pointer items-center justify-between gap-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
    >
      <span>
        <span class="block text-subheading">{title}</span>
        <span class="block text-secondary text-text-muted">{note}</span>
      </span>
      <span class="flex items-center gap-2 text-subheading">
        {value}
        <ChevronRight size={18} aria-hidden />
      </span>
    </button>
  );
}

/** The two dates a schedule is limited to, every year. A season may run over the new year. */
export function SeasonSheet({
  open,
  onClose,
  season,
  onSave,
  onClear,
}: {
  open: boolean;
  onClose: () => void;
  season: { start: MonthDay; end: MonthDay } | undefined;
  onSave: (season: { start: MonthDay; end: MonthDay }) => void;
  onClear: () => void;
}) {
  const [start, setStart] = useState(season?.start ?? DEFAULT_SEASON.start);
  const [end, setEnd] = useState(season?.end ?? DEFAULT_SEASON.end);
  const [editing, setEditing] = useState<'Start' | 'End' | undefined>();
  useEffect(() => {
    if (!open) return;
    setStart(season?.start ?? DEFAULT_SEASON.start);
    setEnd(season?.end ?? DEFAULT_SEASON.end);
  }, [open]);
  return (
    <>
      <Sheet open={open} onClose={onClose} title="Season">
        <div class="flex flex-col gap-4">
          <p class="flex items-start gap-2 text-secondary text-text-muted">
            <Info size={16} aria-hidden class="mt-0.5 shrink-0" />
            The schedule only runs between these two dates, every year. Outside them it is skipped.
          </p>
          <div class="divide-y divide-edge rounded-lg border border-edge bg-glass px-4">
            <SeasonRow
              title="Starts"
              note="Not before this date"
              value={monthDayLabel(start)}
              onClick={() => setEditing('Start')}
            />
            <SeasonRow
              title="Ends"
              note="Not after this date"
              value={monthDayLabel(end)}
              onClick={() => setEditing('End')}
            />
          </div>
          <Button
            block
            onClick={() => {
              onSave({ start, end });
              onClose();
            }}
          >
            Save season
          </Button>
          {season ? (
            <Button
              block
              variant={ButtonVariant.Remove}
              onClick={() => {
                onClear();
                onClose();
              }}
            >
              Clear season
            </Button>
          ) : null}
        </div>
      </Sheet>
      <DayMonthSheet
        open={editing === 'Start'}
        onClose={() => setEditing(undefined)}
        title="Season starts"
        value={start}
        onConfirm={setStart}
      />
      <DayMonthSheet
        open={editing === 'End'}
        onClose={() => setEditing(undefined)}
        title="Season ends"
        value={end}
        onConfirm={setEnd}
      />
    </>
  );
}
