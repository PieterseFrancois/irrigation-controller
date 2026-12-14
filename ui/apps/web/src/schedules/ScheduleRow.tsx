// SPDX-License-Identifier: MIT
import { SourceChip, SourceChipSize, Toggle } from '@irrigation/components';
import { schedulesPath } from '../lib/schedulesRoute';
import { DayCircles, StatusLine } from './ScheduleCard';
import { StatusKind, type ScheduleView } from './scheduleView';

const RING: Record<StatusKind, string> = {
  [StatusKind.Running]: 'border-recycled',
  [StatusKind.Paused]: 'border-warning',
  [StatusKind.OutOfSeason]: 'border-edge opacity-70',
  [StatusKind.Off]: 'border-edge opacity-70',
  [StatusKind.Next]: 'border-edge',
  [StatusKind.None]: 'border-edge',
};

/** One schedule as a row, for a tablet: time, name, days, when it runs next, and the switch. */
export function ScheduleRow({
  view,
  onSwitch,
  disabled,
}: {
  view: ScheduleView;
  onSwitch: (on: boolean) => void;
  disabled: boolean;
}) {
  return (
    <article class={`relative rounded-lg border bg-glass px-5 py-3 ${RING[view.status.kind]}`}>
      <a
        href={schedulesPath.edit(view.id)}
        aria-label={`${view.name}, ${view.time}. Edit`}
        class="absolute inset-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
      />
      <div class="pointer-events-none relative grid grid-cols-[88px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 lg:grid-cols-[110px_minmax(0,1fr)_272px_260px]">
        <span class="row-span-2 text-title tabular lg:row-span-1">{view.time}</span>
        <div class="col-start-2 row-start-1 min-w-0">
          <h2 class="text-subheading lg:truncate">{view.name}</h2>
          <p class="mt-0.5 flex items-center gap-2 text-secondary text-text-muted">
            {view.source ? (
              <SourceChip
                size={SourceChipSize.Small}
                sourceId={view.source.id}
                name={view.source.name}
                colour={view.source.colour}
              />
            ) : null}
            {view.summary}
            {view.season ? ` · ${view.season}` : ''}
          </p>
        </div>
        <div class="col-span-2 col-start-2 row-start-2 lg:col-span-1 lg:col-start-3 lg:row-start-1">
          {view.repeat.kind === 'Days' ? (
            <DayCircles days={view.repeat.days} />
          ) : (
            <span class="inline-flex min-h-8 items-center rounded-pill border border-edge px-3 text-label">
              {view.repeat.label}
            </span>
          )}
        </div>
        <div class="col-start-3 row-start-1 flex items-center justify-end gap-4 lg:col-start-4">
          <StatusLine status={view.status} />
          <span class="pointer-events-auto relative z-10">
            <Toggle
              label={`${view.name} on`}
              checked={view.on}
              onChange={onSwitch}
              disabled={disabled}
            />
          </span>
        </div>
      </div>
    </article>
  );
}
