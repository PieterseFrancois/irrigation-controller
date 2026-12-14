// SPDX-License-Identifier: MIT
import { TriangleAlert } from 'lucide-preact';
import type { PeriodTotals, Run, Zone } from '@irrigation/api';
import { SearchField, ZoneRow } from '@irrigation/components';
import { useScrollFade } from '../lib/scrollFade';
import { SortMenu } from './SortMenu';
import { historyPath } from '../lib/historyRoute';
import { matchesSearch } from '../dashboard/zones/zoneFilter';
import {
  HistoryRange,
  Measure,
  ZoneSort,
  formatLitres,
  formatTotalTime,
  lastRunCaption,
  sortRows,
  sumZones,
  type ZoneHistoryRow,
} from './historyModel';
import { historyRange, zoneQuery, zoneSort } from './historyState';

const SORTS = [
  { value: ZoneSort.Number, label: 'By number' },
  { value: ZoneSort.MostWater, label: 'Most water' },
  { value: ZoneSort.Name, label: 'By name' },
];

/** The words over the list, which say what its figures add up. */
function heading(range: HistoryRange): string {
  switch (range) {
    case HistoryRange.Last7:
      return 'This week';
    case HistoryRange.Last30:
      return 'Last 30 days';
    case HistoryRange.Months:
      return 'This year, month by month';
    case HistoryRange.Years:
      return 'All years';
  }
}

/** The line under a zone's name: its last run for a week, or what the figures cover. */
function caption(
  range: HistoryRange,
  last: Run | undefined,
  nowSec: number,
  posix: string,
): string {
  switch (range) {
    case HistoryRange.Last7:
      return last ? lastRunCaption(last, nowSec, posix) : 'No runs this week';
    case HistoryRange.Last30:
      return 'Last 30 days';
    default:
      return 'Total for the period';
  }
}

/**
 * Every zone that ran in the range, with the water it used. A zone whose litres were worked out
 * from a shared flow says "estimate". A zone that was removed keeps its history, under the name
 * it had. A zone whose source has no meter shows minutes, not litres.
 */
export function ZoneHistoryList({
  periods,
  zones,
  lastRuns,
  nowSec,
  posix,
  scrolls = false,
  measure,
}: {
  /** What the figures are in. With no flow meter it is minutes. */
  measure: Measure;
  /** The list scrolls inside its card, which fills the room it is given. */
  scrolls?: boolean;
  periods: PeriodTotals[];
  zones: Zone[];
  /** The latest run of each zone, for the captions. */
  lastRuns: Map<number, Run>;
  nowSec: number;
  posix: string;
}) {
  const fade = useScrollFade<HTMLUListElement>();
  const range = historyRange.value;
  const current = new Map(zones.map((z) => [z.id, z]));
  const rows: ZoneHistoryRow[] = sumZones(periods).map((t) => ({
    zoneId: t.zoneId,
    output: current.get(t.zoneId)?.output ?? t.zoneOutput,
    name: current.get(t.zoneId)?.name ?? t.zoneName,
    removed: !current.has(t.zoneId),
    totals: t,
  }));
  const shown = sortRows(rows, zoneSort.value, measure).filter((r) =>
    matchesSearch({ name: r.name, output: r.output }, zoneQuery.value),
  );

  return (
    <section aria-label="Zones" class={`flex min-h-0 flex-col gap-3 ${scrolls ? 'flex-1' : ''}`}>
      {/* What the figures cover, for screen readers. The Water card shows the range. */}
      <h2 class="sr-only">{heading(range)}</h2>
      <div class="flex items-center gap-2">
        <div class="min-w-0 flex-1">
          <SearchField
            value={zoneQuery.value}
            onChange={(q) => {
              zoneQuery.value = q;
            }}
            placeholder="Find a zone"
            label="Search zones"
          />
        </div>
        <SortMenu
          options={SORTS}
          value={zoneSort.value}
          onChange={(v) => {
            zoneSort.value = v;
          }}
          label="Order of zones"
        />
      </div>

      {shown.length === 0 ? (
        <p class="rounded-lg border border-dashed border-edge px-4 py-8 text-center text-secondary text-text-muted">
          {zoneQuery.value !== '' ? 'No zone matches that.' : 'No zone has watered in this range.'}
        </p>
      ) : (
        <ul
          ref={fade.ref}
          onScroll={fade.onScroll}
          style={scrolls ? fade.style : undefined}
          class={`divide-y divide-edge rounded-lg border border-edge bg-glass ${
            scrolls ? 'min-h-0 flex-1 overflow-y-auto' : 'overflow-hidden'
          }`}
        >
          {shown.map((r) => {
            const useLitres = measure === Measure.Litres && r.totals.litres !== undefined;
            const estimated = useLitres && r.totals.litresEstimated === true;
            return (
              <li key={r.zoneId}>
                <ZoneRow
                  output={r.output}
                  name={r.name}
                  caption={
                    r.removed
                      ? 'Removed zone'
                      : caption(range, lastRuns.get(r.zoneId), nowSec, posix)
                  }
                  onClick={() => {
                    window.location.hash = historyPath.zone(r.zoneId);
                  }}
                  trailing={
                    <span class="flex flex-col items-end text-right">
                      <span class="text-subheading tabular">
                        {useLitres
                          ? `${estimated ? 'about ' : ''}${formatLitres(r.totals.litres ?? 0)}`
                          : formatTotalTime(r.totals.sec)}
                      </span>
                      {estimated ? (
                        <span class="text-caption text-text-muted">estimate</span>
                      ) : r.totals.problems > 0 ? (
                        <span class="inline-flex items-center gap-1 text-caption text-warning">
                          <TriangleAlert size={12} aria-hidden />
                          {r.totals.problems} {r.totals.problems === 1 ? 'problem' : 'problems'}
                        </span>
                      ) : null}
                    </span>
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
