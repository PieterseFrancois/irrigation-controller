// SPDX-License-Identifier: MIT
import { SlidersHorizontal } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import type { Run } from '@irrigation/api';
import { SegmentedSwitch } from '@irrigation/components';
import { controller } from '../lib/controller';
import { useScrollFade } from '../lib/scrollFade';
import { store } from '../store';
import { RunDetailsSheet } from './RunDetailsSheet';
import { NO_FILTER, RunFilterSheet, filterCount, type RunFilter } from './RunFilterSheet';
import { RunRow } from './RunRow';
import { groupRunsByDay } from './historyModel';
import { runsFocusDay, showMonthlyTotals } from './historyState';
import { formatDuration } from '../dashboard/model';

const MODES = [
  { value: 'All', label: 'All runs' },
  { value: 'Problems', label: 'Problems' },
];
const PAGE = 40;

/** The Runs tab: every run, newest first, a card for each day with the day's total. */
export function RunsList() {
  const fade = useScrollFade<HTMLDivElement>();
  const [mode, setMode] = useState('All');
  const [filter, setFilter] = useState<RunFilter>(NO_FILTER);
  const [filtering, setFiltering] = useState(false);
  const [open, setOpen] = useState<Run | undefined>();
  const [runs, setRuns] = useState<Run[]>([]);
  const [next, setNext] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string | undefined>();
  const version = store.runsVersion.value;
  const posix = store.controllerInfo.data.value?.timeZone.posix ?? 'UTC0';
  const zones = store.zones.data.value ?? [];
  const sources = store.sourcesById.value;
  const dualSource = store.settings.data.value?.dualSource ?? false;
  const zoneNames = new Map(zones.map((z) => [z.id, z.name]));

  async function load(before?: number): Promise<void> {
    setLoading(true);
    try {
      const page = await controller.runs({
        limit: PAGE,
        ...(before !== undefined ? { before } : {}),
        ...(mode === 'Problems' ? { problems: true } : {}),
        ...filter,
      });
      setRuns((current) => (before === undefined ? page.runs : [...current, ...page.runs]));
      setNext(page.next);
      setFailed(undefined);
    } catch (e) {
      setFailed(e instanceof Error ? e.message : 'Could not load the runs.');
    } finally {
      setLoading(false);
    }
  }

  // Start again from the newest run when the choice changes or a run finishes.
  useEffect(() => {
    void load();
  }, [mode, filter, version]);

  const groups = groupRunsByDay(runs, store.nowSec.value, posix);

  // "See the runs" on the chart comes here to a day.
  const focus = runsFocusDay.value;
  useEffect(() => {
    if (!focus || loading) return;
    document.getElementById(`run-day-${focus}`)?.scrollIntoView({ block: 'start' });
    runsFocusDay.value = undefined;
  }, [focus, loading]);

  const count = filterCount(filter);
  return (
    <>
      <div class="mb-3 flex shrink-0 items-center gap-3">
        <div class="min-w-0 flex-1">
          <SegmentedSwitch
            options={MODES}
            value={mode}
            onChange={setMode}
            label="Runs shown"
            fill
          />
        </div>
        <button
          type="button"
          onClick={() => setFiltering(true)}
          class="inline-flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-pill border border-edge bg-inset px-4 text-label hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          <SlidersHorizontal size={18} aria-hidden />
          Filter{count > 0 ? ` ${count}` : ''}
        </button>
      </div>

      <div
        ref={fade.ref}
        onScroll={fade.onScroll}
        style={fade.style}
        class="min-h-0 flex-1 overflow-y-auto"
      >
        {failed ? (
          <p role="alert" class="mb-3 text-secondary text-error">
            {failed}
          </p>
        ) : null}

        {groups.length === 0 && !loading ? (
          <section
            aria-label="No runs"
            class="rounded-lg border border-dashed border-edge px-6 py-12 text-center"
          >
            <h2 class="text-subheading">
              {mode === 'Problems' || count > 0 ? 'No runs match' : 'No runs yet'}
            </h2>
            <p class="mt-1 text-secondary text-text-muted">
              {mode === 'Problems'
                ? 'Nothing has gone wrong in the last 30 days.'
                : count > 0
                  ? 'Clear the filters to see every run.'
                  : 'Runs show here once a zone has watered.'}
            </p>
          </section>
        ) : null}

        <div class="flex flex-col gap-4">
          {groups.map((g) => (
            <section key={g.date} id={`run-day-${g.date}`} aria-label={g.label}>
              <div class="mb-1 flex items-baseline justify-between px-1">
                <h2 class="text-overline text-text-muted uppercase">{g.label}</h2>
                <span class="text-caption text-text-muted tabular">
                  {formatDuration(g.totalSec)}
                </span>
              </div>
              <ul class="divide-y divide-edge overflow-hidden rounded-lg border border-edge bg-glass">
                {g.runs.map((run) => (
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
            </section>
          ))}
        </div>

        {next !== null ? (
          <button
            type="button"
            disabled={loading}
            onClick={() => void load(next)}
            class="mx-auto mt-4 flex min-h-touch cursor-pointer items-center rounded-pill border border-edge px-6 text-label hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:opacity-50"
          >
            Show older runs
          </button>
        ) : groups.length > 0 ? (
          <p class="mt-4 px-2 text-center text-secondary text-text-muted">
            That is every run kept. Runs are kept for 30 days.{' '}
            <button
              type="button"
              onClick={showMonthlyTotals}
              class="cursor-pointer underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            >
              See the monthly totals
            </button>
          </p>
        ) : null}
      </div>

      <RunFilterSheet
        open={filtering}
        onClose={() => setFiltering(false)}
        value={filter}
        onApply={setFilter}
        zones={zones}
        sources={dualSource ? store.activeSources.value : []}
      />
      <RunDetailsSheet
        run={open}
        onClose={() => setOpen(undefined)}
        posix={posix}
        sources={sources}
        zoneNames={zoneNames}
        dualSource={dualSource}
      />
    </>
  );
}
