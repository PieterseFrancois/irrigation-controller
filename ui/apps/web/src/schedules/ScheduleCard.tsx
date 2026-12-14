// SPDX-License-Identifier: MIT
import { CalendarDays, Clock, TriangleAlert } from 'lucide-preact';
import { SourceChip, SourceChipSize, Toggle } from '@irrigation/components';
import { schedulesPath } from '../lib/schedulesRoute';
import { DAY_LETTERS } from './scheduleModel';
import { StatusKind, daysSpoken, type ScheduleView } from './scheduleView';

/** The seven day circles of a repeating schedule: filled for a day it runs, an outline for one it does not. */
export function DayCircles({ days }: { days: boolean[] }) {
  return (
    <div role="img" aria-label={daysSpoken(days)} class="flex gap-2">
      {DAY_LETTERS.map((letter, i) => (
        <span
          key={i}
          aria-hidden
          class={`flex size-8 items-center justify-center rounded-full text-label ${
            days[i] ? 'bg-light-fill text-on-light' : 'border border-edge text-text-muted'
          }`}
        >
          {letter}
        </span>
      ))}
    </div>
  );
}

/** What a schedule's state says: an icon or a dot as well as words, and a colour for the ones that matter. */
export function StatusLine({ status }: { status: ScheduleView['status'] }) {
  switch (status.kind) {
    case StatusKind.Running:
      return (
        <span class="flex items-center gap-2 text-label text-recycled">
          <span aria-hidden class="size-2 rounded-full bg-recycled" />
          {status.text}
        </span>
      );
    case StatusKind.Paused:
      return (
        <span class="flex items-center gap-2 text-label text-warning">
          <TriangleAlert size={16} aria-hidden />
          {status.text}
        </span>
      );
    case StatusKind.Off:
      return <span class="text-label text-text-muted">{status.text}</span>;
    case StatusKind.OutOfSeason:
      return (
        <span class="flex items-center gap-2 text-label text-text-muted">
          <CalendarDays size={16} aria-hidden />
          {status.text}
        </span>
      );
    default:
      return (
        <span class="flex items-center gap-2 text-label">
          <Clock size={16} aria-hidden class="text-text-muted" />
          {status.text}
        </span>
      );
  }
}

const RING: Record<StatusKind, string> = {
  [StatusKind.Running]: 'border-recycled',
  [StatusKind.Paused]: 'border-warning',
  [StatusKind.OutOfSeason]: 'border-edge opacity-70',
  [StatusKind.Off]: 'border-edge opacity-70',
  [StatusKind.Next]: 'border-edge',
  [StatusKind.None]: 'border-edge',
};

/**
 * One schedule as a card, for a phone. The whole card opens the editor, except the switch, which
 * changes it on the spot. A running schedule has a lime outline and a paused one an amber outline.
 */
export function ScheduleCard({
  view,
  onSwitch,
  disabled,
}: {
  view: ScheduleView;
  onSwitch: (on: boolean) => void;
  disabled: boolean;
}) {
  return (
    <article class={`relative rounded-lg border bg-glass p-4 ${RING[view.status.kind]}`}>
      <a
        href={schedulesPath.edit(view.id)}
        aria-label={`${view.name}, ${view.time}. Edit`}
        class="absolute inset-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
      />
      <div class="pointer-events-none relative flex items-center justify-between gap-3">
        <div class="flex min-w-0 items-baseline gap-3">
          <span class="text-title tabular">{view.time}</span>
          <h2 class="truncate text-subheading">{view.name}</h2>
        </div>
        <div class="pointer-events-auto relative z-10">
          <Toggle
            label={`${view.name} on`}
            checked={view.on}
            onChange={onSwitch}
            disabled={disabled}
          />
        </div>
      </div>
      <div class="pointer-events-none relative mt-3">
        {view.repeat.kind === 'Days' ? (
          <DayCircles days={view.repeat.days} />
        ) : (
          <span class="inline-flex min-h-8 items-center rounded-pill border border-edge px-3 text-label">
            {view.repeat.label}
          </span>
        )}
      </div>
      <div class="pointer-events-none relative mt-3 flex items-center justify-between gap-3">
        <span class="flex min-w-0 items-center gap-2 text-secondary text-text-muted">
          {view.source ? (
            <SourceChip
              size={SourceChipSize.Small}
              sourceId={view.source.id}
              name={view.source.name}
              colour={view.source.colour}
            />
          ) : null}
          {view.summary}
        </span>
        <StatusLine status={view.status} />
      </div>
      {view.season ? (
        <p class="pointer-events-none relative mt-2 flex items-center gap-2 text-secondary text-text-muted">
          <CalendarDays size={14} aria-hidden />
          Season: {view.season}
        </p>
      ) : null}
    </article>
  );
}
