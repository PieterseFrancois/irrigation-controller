// SPDX-License-Identifier: MIT
import { useState } from 'preact/hooks';
import type { Run, ZoneSummary } from '@irrigation/api';
import { controller } from '../lib/controller';
import { useScrollFade } from '../lib/scrollFade';
import { features } from '../lib/features';
import { historyPath } from '../lib/historyRoute';
import { useFetched } from '../lib/useFetched';
import { PageHeader } from '../layout/PageHeader';
import { store } from '../store';
import { dayMonth, localDay } from '../schedules/scheduleModel';
import { allowedWaterLabel } from '../dashboard/model';
import { RunDetailsSheet } from './RunDetailsSheet';
import { RunRow } from './RunRow';
import { formatLitres, formatTotalTime } from './historyModel';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div class="rounded-lg border border-edge bg-inset px-4 py-3">
      <p class="text-secondary text-text-muted">{label}</p>
      <p class="mt-1 text-heading tabular">{value}</p>
    </div>
  );
}

/** One zone's history: this month in four figures, then its recent runs. */
export function ZoneHistoryPage({ id }: { id: number }) {
  const fade = useScrollFade<HTMLUListElement>();
  const [open, setOpen] = useState<Run | undefined>();
  const version = store.runsVersion.value;
  const posix = store.controllerInfo.data.value?.timeZone.posix ?? 'UTC0';
  const zone = store.zonesById.value.get(id);
  const sources = store.sourcesById.value;
  const dualSource = store.settings.data.value?.dualSource ?? false;
  const zoneNames = new Map([...store.zonesById.value.values()].map((z) => [z.id, z.name]));

  const summary = useFetched<ZoneSummary>(() => controller.zoneSummary(id), [id, version]);
  const runs = useFetched<Run[]>(
    async () => (await controller.runs({ zoneId: id, limit: 30 })).runs,
    [id, version],
  );

  const title = zone?.name ?? runs.data?.[0]?.zoneName ?? 'Removed zone';
  const s = summary.data;
  const allowed = zone ? allowedWaterLabel(zone, sources, dualSource) : undefined;

  return (
    <div class="mx-auto flex min-h-0 w-full max-w-[760px] flex-1 flex-col">
      <PageHeader title={title} back={historyPath.zones} />
      {!zone ? (
        <p class="mb-3 text-secondary text-text-muted">This zone was removed. Its history stays.</p>
      ) : null}
      {s ? (
        <div class="grid grid-cols-2 gap-3">
          <Stat label="Runs this month" value={String(s.runsThisMonth)} />
          <Stat
            label="Water this month"
            value={
              s.litresThisMonth !== undefined && features.flowMeter
                ? formatLitres(s.litresThisMonth)
                : formatTotalTime(s.secThisMonth)
            }
          />
          <Stat
            label="Last interrupted"
            value={
              s.lastInterruptedAt !== undefined
                ? `${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][localDay(s.lastInterruptedAt, posix).weekday]} ${dayMonth(localDay(s.lastInterruptedAt, posix).iso)}`
                : 'Never'
            }
          />
          {allowed ? <Stat label="Allowed water" value={allowed} /> : null}
        </div>
      ) : (
        <p class="text-secondary text-text-muted" role="status">
          {summary.error ?? 'Loading'}
        </p>
      )}

      <h2 class="mt-5 mb-2 shrink-0 px-1 text-overline text-text-muted uppercase">Recent runs</h2>
      {runs.data && runs.data.length === 0 ? (
        <p class="rounded-lg border border-dashed border-edge px-4 py-8 text-center text-secondary text-text-muted">
          This zone has not run in the last 30 days.
        </p>
      ) : (
        <ul
          ref={fade.ref}
          onScroll={fade.onScroll}
          style={fade.style}
          class="min-h-0 divide-y divide-edge overflow-y-auto rounded-lg border border-edge bg-glass"
        >
          {(runs.data ?? []).map((run) => (
            <RunRow
              key={run.id}
              run={run}
              posix={posix}
              sources={sources}
              dualSource={dualSource}
              onOpen={setOpen}
            />
          ))}
        </ul>
      )}
      <RunDetailsSheet
        run={open}
        onClose={() => setOpen(undefined)}
        posix={posix}
        sources={sources}
        zoneNames={zoneNames}
        dualSource={dualSource}
        showZoneLink={false}
      />
    </div>
  );
}
