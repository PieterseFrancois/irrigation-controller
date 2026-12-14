// SPDX-License-Identifier: MIT
import { ChevronLeft, ChevronRight, Info } from 'lucide-preact';
import type { PeriodTotals, Source } from '@irrigation/api';
import {
  RangeButton,
  SegmentedSwitch,
  SourceChip,
  SourceChipSize,
  SourceIcon,
  SwitchSize,
} from '@irrigation/components';
import { WaterChart } from './WaterChart';
import {
  HistoryRange,
  Measure,
  RANGE_GROUPS,
  chartSources,
  columnsFrom,
  formatMeasure,
  grandTotal,
  isMetered,
} from './historyModel';
import {
  chooseRange,
  historyMeasure,
  measureFor,
  historyRange,
  historyYear,
  pickedColumn,
  showRunsOn,
} from './historyState';

const MEASURES = [
  { value: Measure.Litres, label: 'Litres' },
  { value: Measure.Minutes, label: 'Minutes' },
];

/**
 * The water card: litres or minutes, over a range, as columns you can pick. The picked column
 * says what each source used. Only sources with a meter have litres, so with none the card shows
 * minutes only and has no Litres choice.
 */
export function WaterCard({
  periods,
  sources,
  year,
  earliestYear,
  currentYear,
  fill = false,
}: {
  /** Fit the height of the space around it, so a page that does not scroll needs no scrolling here. */
  fill?: boolean;
  periods: PeriodTotals[];
  /** Sources in use, in slot order. */
  sources: Source[];
  year: number;
  earliestYear: number;
  currentYear: number;
}) {
  const hasMeter = sources.some(isMetered);
  const measure = measureFor(hasMeter);
  const range = historyRange.value;
  const columns = columnsFrom(periods, range, measure, sources);
  const used = chartSources(sources, measure);
  const unmetered = sources.filter((s) => !isMetered(s));
  const picked = columns.find((c) => c.key === pickedColumn.value) ?? columns[columns.length - 1];
  const daily = range === HistoryRange.Last7 || range === HistoryRange.Last30;

  return (
    <section
      aria-label="Water"
      class={`rounded-lg border border-edge bg-glass p-4 ${fill ? 'flex h-full min-h-0 flex-col' : ''}`}
    >
      <div class="mb-3 flex items-center justify-between gap-3">
        <h2 class="text-subheading">Water</h2>
        {hasMeter ? (
          <SegmentedSwitch
            options={MEASURES}
            value={measure}
            onChange={(m) => {
              historyMeasure.value = m;
            }}
            label="Water shown in"
            size={SwitchSize.Slim}
          />
        ) : (
          <span class="text-secondary text-text-muted">In minutes</span>
        )}
      </div>

      <RangeButton
        groups={RANGE_GROUPS}
        value={range}
        onChange={chooseRange}
        title="Show water for"
      />

      {range === HistoryRange.Months ? (
        <div class="mt-3 flex items-center justify-between gap-2">
          <StepButton
            label="Earlier year"
            disabled={year <= earliestYear}
            onClick={() => {
              historyYear.value = year - 1;
              pickedColumn.value = undefined;
            }}
            icon={<ChevronLeft size={18} aria-hidden />}
          />
          <p class="text-label">{`Jan to Dec ${year}`}</p>
          <StepButton
            label="Later year"
            disabled={year >= currentYear}
            onClick={() => {
              historyYear.value = year + 1;
              pickedColumn.value = undefined;
            }}
            icon={<ChevronRight size={18} aria-hidden />}
          />
        </div>
      ) : null}

      <div class="mt-3 flex items-center justify-between gap-3">
        <ul class="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption">
          {used.map((s) => (
            <li key={s.id} class="inline-flex items-center gap-1.5">
              <SourceChip
                sourceId={s.id}
                name={s.name}
                colour={s.colour}
                size={SourceChipSize.Small}
              />
              <span style={{ color: s.colour }}>
                <SourceIcon name={s.icon} size={14} />
              </span>
              {s.name}
            </li>
          ))}
        </ul>
        <p class="shrink-0 text-caption text-text-muted tabular">
          {formatMeasure(grandTotal(columns), measure)} total
        </p>
      </div>

      <div class={`mt-2 ${fill ? 'min-h-0 flex-1' : ''}`}>
        <WaterChart
          fill={fill}
          columns={columns}
          sources={used}
          measure={measure}
          picked={picked?.key}
          onPick={(key) => {
            pickedColumn.value = key;
          }}
          scrolls={range === HistoryRange.Last30}
        />
      </div>

      {measure === Measure.Litres && unmetered.length > 0 ? (
        <p class="mt-2 flex items-start gap-2 text-caption text-text-muted">
          <Info size={14} aria-hidden class="mt-0.5 shrink-0" />
          {unmetered.map((s) => s.name).join(' and ')} has no flow meter, so it is not in the
          litres. Choose Minutes to see it.
        </p>
      ) : null}

      {picked ? (
        <div class={`border-t border-edge mt-3 pt-3`}>
          <div class="flex items-baseline justify-between gap-3">
            <h3 class="text-subheading">{picked.name}</h3>
            {daily ? (
              <button
                type="button"
                onClick={() => showRunsOn(picked.key)}
                class="min-h-touch cursor-pointer text-label underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
              >
                See the runs
              </button>
            ) : range === HistoryRange.Years ? (
              <button
                type="button"
                onClick={() => {
                  historyYear.value = Number(picked.key);
                  chooseRange(HistoryRange.Months);
                }}
                class="min-h-touch cursor-pointer text-label underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
              >
                See the months
              </button>
            ) : (
              <span class="text-caption text-text-muted">Totals only</span>
            )}
          </div>
          <dl
            class="mt-2 grid gap-3 pb-1"
            style={{
              gridTemplateColumns: `repeat(${used.length + (used.length > 1 ? 1 : 0)}, minmax(0, 1fr))`,
            }}
          >
            {used.map((s) => {
              const part = picked.parts.find((p) => p.sourceId === s.id);
              return (
                <div key={s.id} class="flex min-w-0 flex-col gap-1">
                  <dt class="inline-flex items-center gap-2 text-caption text-text-muted">
                    <span style={{ color: s.colour }}>
                      <SourceIcon name={s.icon} size={14} />
                    </span>
                    <span class="truncate">{s.name}</span>
                  </dt>
                  <dd class="tabular text-label">{formatMeasure(part?.value ?? 0, measure)}</dd>
                </div>
              );
            })}
            {used.length > 1 ? (
              <div class="flex min-w-0 flex-col gap-1">
                <dt class="text-caption text-text-muted">Total</dt>
                <dd class="tabular text-label">{formatMeasure(picked.total, measure)}</dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}

      {!daily ? (
        <p class="mt-2 flex items-start gap-2 rounded-md bg-inset px-3 py-2 text-secondary">
          <Info size={16} aria-hidden class="mt-0.5 shrink-0" />
          Per run data is kept for the last 30 days. Monthly and yearly totals are kept for good.
        </p>
      ) : null}
    </section>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  icon,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  icon: preact.ComponentChildren;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:cursor-default disabled:opacity-40"
    >
      {icon}
    </button>
  );
}
