// SPDX-License-Identifier: MIT
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Info } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { Button } from '../buttons/Button';
import {
  addMonths,
  longDateLabel,
  monthGrid,
  monthLabel,
  monthName,
  monthShortName,
  parseIso,
  shortDateLabel,
} from '../logic/calendar';
import { pressable } from '../logic/interactive';
import { Sheet } from './Sheet';
import { WheelPicker } from '../inputs/WheelPicker';

export type DatePickerSheetProps = {
  open: boolean;
  onClose: () => void;
  /** The date to start from, "YYYY-MM-DD". */
  value: string;
  /** Today, "YYYY-MM-DD", which is outlined. */
  today: string;
  /** Dates before this cannot be chosen. */
  min?: string;
  /** Dates after this cannot be chosen. */
  max?: string;
  /** The first and last year the month and year view offers. Default: ten either side of today. */
  years?: { from: number; to: number };
  /** Called with "YYYY-MM-DD" when the person confirms. */
  onConfirm: (date: string) => void;
  /** The sheet's heading. Default "Date". */
  title?: string;
  /** Quick choices over the calendar, for example "1 week". Tapping one chooses its date. */
  chips?: { label: string; iso: string }[];
  /** A line under the calendar about the date chosen, in place of the Today and Chosen key. */
  note?: (iso: string) => string;
  /** The words on the button, from the date chosen. Default "Set Saturday 12 Dec". */
  confirmLabel?: (iso: string) => string;
  /** A last choice under the button, for example Clear pause. Leave it out to have none. */
  onClear?: () => void;
  clearLabel?: string;
};

const roundButton = `${pressable} inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-edge hover:bg-glass disabled:cursor-not-allowed disabled:border-dashed disabled:text-text-muted disabled:hover:bg-transparent`;
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * Choose a date from a calendar that starts its week on Monday. The month name opens a view for
 * jumping to another month or year. Nothing is chosen until the one button at the bottom is
 * pressed.
 */
export function DatePickerSheet(props: DatePickerSheetProps) {
  const { open, onClose, value, today } = props;
  const start = parseIso(value) ?? parseIso(today) ?? { year: 2026, month: 1, day: 1 };
  const [view, setView] = useState<'Days' | 'Months'>('Days');
  const [cursor, setCursor] = useState({ year: start.year, month: start.month });
  const [chosen, setChosen] = useState(value);

  // Each time it opens, start again from the date it was given.
  useEffect(() => {
    if (!open) return;
    setView('Days');
    setCursor({ year: start.year, month: start.month });
    setChosen(value);
  }, [open]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={view === 'Days' ? (props.title ?? 'Date') : 'Jump to a month'}
    >
      {open && view === 'Days' ? (
        <Days
          {...props}
          cursor={cursor}
          chosen={chosen}
          onChoose={setChosen}
          onMove={(n) => setCursor((c) => addMonths(c.year, c.month, n))}
          onJump={() => setView('Months')}
          onConfirm={(date) => {
            props.onConfirm(date);
            onClose();
          }}
          onClear={
            props.onClear
              ? () => {
                  props.onClear?.();
                  onClose();
                }
              : undefined
          }
          onChip={(iso) => {
            setChosen(iso);
            const d = parseIso(iso);
            if (d) setCursor({ year: d.year, month: d.month });
          }}
        />
      ) : null}
      {open && view === 'Months' ? (
        <Months
          {...props}
          cursor={cursor}
          onShow={(next) => {
            setCursor(next);
            setView('Days');
          }}
        />
      ) : null}
    </Sheet>
  );
}

function Days({
  today,
  min,
  max,
  cursor,
  chosen,
  onChoose,
  onMove,
  onJump,
  onConfirm,
  chips,
  note,
  confirmLabel,
  onClear,
  clearLabel,
  onChip,
}: DatePickerSheetProps & {
  cursor: { year: number; month: number };
  chosen: string;
  onChoose: (iso: string) => void;
  onMove: (n: number) => void;
  onJump: () => void;
  onChip: (iso: string) => void;
}) {
  const weeks = monthGrid(cursor.year, cursor.month);
  const outOfRange = (iso: string): boolean =>
    (min !== undefined && iso < min) || (max !== undefined && iso > max);
  return (
    <>
      {chips && chips.length > 0 ? (
        <div class="mb-4 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => onChip(chip.iso)}
              aria-pressed={chosen === chip.iso}
              class={`${pressable} min-h-touch rounded-pill border px-4 text-label ${
                chosen === chip.iso ? 'border-text bg-glass' : 'border-edge hover:bg-glass'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      ) : null}
      <div class="mb-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onJump}
          aria-label={`${monthLabel(cursor.year, cursor.month)}, jump to a month`}
          class={`${pressable} inline-flex min-h-touch items-center gap-2 text-subheading`}
        >
          {monthLabel(cursor.year, cursor.month)}
          <ChevronDown size={16} aria-hidden />
        </button>
        <div class="flex gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => onMove(-1)}
            class={roundButton}
          >
            <ChevronLeft size={18} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => onMove(1)}
            class={roundButton}
          >
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      </div>
      <div class="grid grid-cols-7 gap-y-1 text-center">
        {WEEK.map((d, i) => (
          <span key={i} aria-hidden class="py-1 text-secondary text-text-muted">
            {d}
          </span>
        ))}
        {weeks.flat().map((cell, i) =>
          cell ? (
            <button
              key={cell.iso}
              type="button"
              aria-label={longDateLabel(cell.iso)}
              aria-pressed={cell.iso === chosen}
              disabled={outOfRange(cell.iso)}
              onClick={() => onChoose(cell.iso)}
              class={`${pressable} mx-auto grid size-11 place-items-center rounded-md text-label tabular disabled:cursor-not-allowed disabled:text-text-muted disabled:opacity-40 ${
                cell.iso === chosen
                  ? 'bg-light-fill text-on-light'
                  : cell.iso === today
                    ? 'border-[1.5px] border-text'
                    : ''
              }`}
            >
              {cell.day}
            </button>
          ) : (
            <span key={`blank-${i}`} aria-hidden />
          ),
        )}
      </div>
      {note && parseIso(chosen) ? (
        <p class="mt-3 mb-4 flex items-start gap-2 text-secondary text-text-muted">
          <Info size={16} aria-hidden class="mt-0.5 shrink-0" />
          {note(chosen)}
        </p>
      ) : (
        <div class="mt-3 mb-4 flex items-center justify-center gap-5 text-secondary text-text-muted">
          <span class="inline-flex items-center gap-2">
            <span aria-hidden class="size-4 rounded-sm border-[1.5px] border-text" /> Today
          </span>
          <span class="inline-flex items-center gap-2">
            <span aria-hidden class="size-4 rounded-sm bg-light-fill" /> Chosen
          </span>
        </div>
      )}
      <Button block disabled={!parseIso(chosen)} onClick={() => onConfirm(chosen)}>
        {confirmLabel ? confirmLabel(chosen) : `Set ${shortDateLabel(chosen)}`}
      </Button>
      {onClear ? (
        <button
          type="button"
          onClick={onClear}
          class="mx-auto mt-2 flex min-h-touch cursor-pointer items-center px-4 text-label text-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          {clearLabel ?? 'Clear'}
        </button>
      ) : null}
    </>
  );
}

function Months({
  today,
  years,
  cursor,
  onShow,
}: DatePickerSheetProps & {
  cursor: { year: number; month: number };
  onShow: (next: { year: number; month: number }) => void;
}) {
  const [pick, setPick] = useState(cursor);
  const [choosingYear, setChoosingYear] = useState(false);
  const thisYear = parseIso(today)?.year ?? pick.year;
  const range = years ?? { from: thisYear - 10, to: thisYear + 10 };
  const yearOptions = Array.from({ length: range.to - range.from + 1 }, (_, i) => ({
    value: range.from + i,
    label: String(range.from + i),
  }));
  const moveYear = (n: number): void =>
    setPick((p) => ({
      ...p,
      year: Math.min(range.to, Math.max(range.from, p.year + n)),
    }));

  return (
    <>
      <p class="mb-3 text-body text-text-muted">
        Tap the year to change it quickly, then choose a month.
      </p>
      <div class="mb-3 flex items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={choosingYear}
          aria-label={`${pick.year}, change the year`}
          onClick={() => setChoosingYear(!choosingYear)}
          class={`${pressable} inline-flex min-h-touch items-center gap-2 text-heading`}
        >
          {pick.year}
          {choosingYear ? (
            <ChevronUp size={18} aria-hidden />
          ) : (
            <ChevronDown size={18} aria-hidden />
          )}
        </button>
        <div class="flex gap-2">
          <button
            type="button"
            aria-label="Previous year"
            disabled={pick.year <= range.from}
            onClick={() => moveYear(-1)}
            class={roundButton}
          >
            <ChevronLeft size={18} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Next year"
            disabled={pick.year >= range.to}
            onClick={() => moveYear(1)}
            class={roundButton}
          >
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      </div>
      {choosingYear ? (
        <WheelPicker
          label="Year"
          value={pick.year}
          onChange={(year) => setPick((p) => ({ ...p, year }))}
          options={yearOptions}
        />
      ) : (
        <div class="grid grid-cols-4 gap-3">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
            <button
              key={month}
              type="button"
              aria-label={monthName(month)}
              aria-pressed={month === pick.month}
              onClick={() => setPick((p) => ({ ...p, month }))}
              class={`${pressable} min-h-14 rounded-md border text-label ${
                month === pick.month
                  ? 'border-light-fill bg-light-fill text-on-light'
                  : 'border-edge'
              }`}
            >
              {monthShortName(month)}
            </button>
          ))}
        </div>
      )}
      <div class="mt-4">
        <Button block onClick={() => onShow(pick)}>
          Show {monthName(pick.month)} {pick.year}
        </Button>
      </div>
    </>
  );
}
