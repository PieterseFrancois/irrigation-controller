// SPDX-License-Identifier: MIT
import type { PeriodTotals, Run } from '@irrigation/api';
import { controller } from '../lib/controller';
import { useIsTablet, useIsWideLayout } from '../lib/media';
import { useScrollFade } from '../lib/scrollFade';
import { useFetched } from '../lib/useFetched';
import { store } from '../store';
import { localDay } from '../schedules/scheduleModel';
import { WaterCard } from './WaterCard';
import { ZoneHistoryList } from './ZoneHistoryList';
import { HistoryRange, Measure, dayRange, fillMonths, isMetered } from './historyModel';
import { historyRange, historyYear, measureFor } from './historyState';

/** The Zones tab: the water card, and every zone that ran with the water it used. */
export function HistoryZones() {
  const tablet = useIsTablet();
  const wide = useIsWideLayout();
  const fade = useScrollFade<HTMLDivElement>();
  const range = historyRange.value;
  const version = store.runsVersion.value;
  const nowSec = store.nowSec.value;
  const posix = store.controllerInfo.data.value?.timeZone.posix ?? 'UTC0';
  const currentYear = Number(localDay(nowSec, posix).iso.slice(0, 4));
  const year = historyYear.value ?? currentYear;
  const zones = store.zones.data.value ?? [];
  const sources = store.activeSources.value;
  const [first, last] = dayRange(
    range === HistoryRange.Last30 ? range : HistoryRange.Last7,
    nowSec,
    posix,
  );

  const periods = useFetched<PeriodTotals[]>(async () => {
    switch (range) {
      case HistoryRange.Last7:
      case HistoryRange.Last30:
        return controller.dailyTotals(first, last);
      case HistoryRange.Months:
        return fillMonths(year, await controller.monthlyTotals(year));
      case HistoryRange.Years:
        return controller.yearlyTotals();
    }
  }, [range, year, version, first, last]);

  const years = useFetched(() => controller.yearlyTotals(), [version]);
  const earliestYear = Math.min(
    currentYear,
    ...(years.data ?? []).map((y) => Number(y.key)).filter((y) => Number.isFinite(y)),
  );

  const latest = useFetched(async () => {
    const page = await controller.runs({ limit: 200 });
    const map = new Map<number, Run>();
    for (const run of page.runs) if (!map.has(run.zoneId)) map.set(run.zoneId, run);
    return map;
  }, [version]);

  const data = periods.data;
  if (!data) {
    return (
      <p class="px-1 text-secondary text-text-muted" role="status">
        {periods.error ?? 'Loading'}
      </p>
    );
  }

  const measure = measureFor(sources.some(isMetered));
  const estimated =
    measure === Measure.Litres && data.some((p) => p.zones.some((z) => z.litresEstimated));
  const card = (
    <WaterCard
      periods={data}
      sources={sources}
      year={year}
      earliestYear={earliestYear}
      currentYear={currentYear}
      fill={wide}
    />
  );

  const list = (
    <>
      <ZoneHistoryList
        scrolls={tablet}
        measure={measure}
        periods={data}
        zones={zones}
        lastRuns={latest.data ?? new Map()}
        nowSec={nowSec}
        posix={posix}
      />
      {estimated ? (
        <p class="px-1 text-secondary text-text-muted">
          Zones marked estimate ran together with others. The measured flow is shared by each zone's
          usual flow. The totals on the card are exact.
        </p>
      ) : null}
    </>
  );
  // A tablet held sideways keeps the page still: the card on one side, and the zones scrolling
  // inside their own card on the other.
  if (wide) {
    return (
      <div class="grid min-h-0 flex-1 grid-cols-2 gap-6">
        <div
          ref={fade.ref}
          onScroll={fade.onScroll}
          style={fade.style}
          class="min-h-0 overflow-y-auto"
        >
          {card}
        </div>
        <div class="flex min-h-0 flex-col gap-3">{list}</div>
      </div>
    );
  }
  // A tablet held upright stacks them, as the design does: the card, then the zones, which fill
  // what is left of the page and scroll inside their own card.
  if (tablet) {
    return (
      <div class="mx-auto flex min-h-0 w-full max-w-[760px] flex-1 flex-col gap-4 overflow-y-auto">
        {card}
        <div class="flex min-h-64 flex-1 flex-col gap-3">{list}</div>
      </div>
    );
  }
  return (
    <div class="mx-auto flex w-full max-w-[760px] flex-col gap-4">
      {card}
      {list}
    </div>
  );
}
