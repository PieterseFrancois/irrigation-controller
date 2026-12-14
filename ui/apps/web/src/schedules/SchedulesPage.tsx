// SPDX-License-Identifier: MIT
import { CalendarDays, Plus } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { SegmentedSwitch, Toast } from '@irrigation/components';
import { PageHeader } from '../layout/PageHeader';
import { useIsTablet } from '../lib/media';
import { schedulesPath } from '../lib/schedulesRoute';
import { store } from '../store';
import { NextSevenDays } from './NextSevenDays';
import { ScheduleCard } from './ScheduleCard';
import { ScheduleRow } from './ScheduleRow';
import { UpcomingList } from './UpcomingList';
import { scheduleView, type ViewContext } from './scheduleView';
import { scheduleToast, switchSchedule } from './schedulesState';

const TABS = [
  { value: 'Schedules', label: 'Schedules' },
  { value: 'Upcoming', label: 'Upcoming' },
];

const addClass =
  'inline-flex h-11 min-w-touch items-center justify-center gap-2 rounded-pill border border-edge px-5 text-label hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text';

/** The Schedules page: every schedule, and what is coming up. */
export function SchedulesPage() {
  const tablet = useIsTablet();
  const [tab, setTab] = useState('Schedules');
  const [problem, setProblem] = useState<string | undefined>();
  const schedules = store.schedules.data.value;
  const online = store.online.value;
  const posix = store.controllerInfo.data.value?.timeZone.posix ?? 'UTC0';
  const dualSource = store.settings.data.value?.dualSource ?? false;
  const toast = scheduleToast.value;

  const header = (
    <PageHeader
      title="Schedules"
      action={
        <a href={schedulesPath.new} class={addClass}>
          <Plus size={18} aria-hidden />
          Add
        </a>
      }
    />
  );

  if (!schedules) return header;

  const ctx: ViewContext = {
    nowSec: store.nowSec.value,
    posix,
    dualSource,
    sources: store.sourcesById.value,
    running: store.running.data.value ?? [],
  };

  async function onSwitch(id: number, on: boolean): Promise<void> {
    const current = store.schedules.data.value?.find((s) => s.id === id);
    if (!current) return;
    setProblem(await switchSchedule(current, on));
  }

  const toastEl = toast ? (
    <Toast
      message={toast.message}
      actionLabel={toast.action?.label}
      onAction={toast.action?.run}
      onDismiss={() => (scheduleToast.value = undefined)}
    />
  ) : null;

  if (schedules.length === 0) {
    return (
      <>
        {header}
        <section
          aria-label="No schedules yet"
          class="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-edge px-6 py-16 text-center"
        >
          <span class="flex size-16 items-center justify-center rounded-lg border border-edge bg-glass">
            <CalendarDays size={28} aria-hidden />
          </span>
          <h2 class="text-subheading">No schedules yet</h2>
          <p class="max-w-[34ch] text-body text-text-muted">
            A schedule starts chosen zones at a set time on the days you pick. You can pause it at
            any time.
          </p>
          <a
            href={schedulesPath.new}
            class="mt-2 inline-flex h-13 items-center justify-center gap-2 rounded-pill bg-light-fill px-6 text-label text-on-light hover:bg-light-fill/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            <Plus size={18} aria-hidden />
            Add a schedule
          </a>
        </section>
        {toastEl}
      </>
    );
  }

  // By the time of day they start, as the design lists them.
  const views = [...schedules]
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.name.localeCompare(b.name))
    .map((s) => ({ s, view: scheduleView(s, ctx) }));
  const problemNote = problem ? (
    <p role="alert" class="mb-3 text-secondary text-error">
      {problem}
    </p>
  ) : null;

  if (tablet) {
    return (
      <>
        {header}
        <div class="flex flex-col gap-6">
          <NextSevenDays
            schedules={schedules}
            sources={ctx.sources}
            dualSource={dualSource}
            nowSec={ctx.nowSec}
            posix={posix}
          />
          <section aria-label="Your schedules">
            <h2 class="mb-2 px-1 text-overline text-text-muted uppercase">Your schedules</h2>
            {problemNote}
            <div class="flex flex-col gap-3">
              {views.map(({ s, view }) => (
                <ScheduleRow
                  key={s.id}
                  view={view}
                  disabled={!online}
                  onSwitch={(on) => void onSwitch(s.id, on)}
                />
              ))}
            </div>
          </section>
        </div>
        {toastEl}
      </>
    );
  }

  return (
    <>
      {header}
      <div class="mb-4">
        <SegmentedSwitch options={TABS} value={tab} onChange={setTab} label="Schedules view" fill />
      </div>
      {tab === 'Upcoming' ? (
        <UpcomingList
          schedules={schedules}
          zones={store.zonesById.value}
          sources={ctx.sources}
          dualSource={dualSource}
          nowSec={ctx.nowSec}
          posix={posix}
        />
      ) : (
        <>
          {problemNote}
          <div class="flex flex-col gap-3">
            {views.map(({ s, view }) => (
              <ScheduleCard
                key={s.id}
                view={view}
                disabled={!online}
                onSwitch={(on) => void onSwitch(s.id, on)}
              />
            ))}
          </div>
        </>
      )}
      {toastEl}
    </>
  );
}
