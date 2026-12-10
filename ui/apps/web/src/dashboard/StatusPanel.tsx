// SPDX-License-Identifier: MIT
import { ChevronDown, Hourglass, Square } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { SourceChip } from '@irrigation/components';
import { SourceState } from '@irrigation/api';
import { controller } from '../lib/controller';
import { useIsTablet } from '../lib/media';
import { remainingSec, store } from '../store';
import { formatClock, statusSummary } from './model';
import { QueueList } from './QueueList';
import { clamp, isTap, settlesOpen } from './panelDrag';

/** One line per water source: its mark, its name and whether it is open. */
function SourceStatusLine() {
  const states = store.sourceStatus.data.value ?? [];
  return (
    <ul class="flex items-center justify-between gap-3 pt-2 text-secondary">
      {store.activeSources.value.map((source) => {
        const open = states.find((s) => s.id === source.id)?.state === SourceState.Open;
        return (
          <li key={source.id} class="flex items-center gap-2">
            <SourceChip sourceId={source.id} name={source.name} colour={source.colour} />
            <span class={open ? 'text-label' : 'text-text-muted'}>
              {source.name} {open ? 'open' : 'closed'}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function RunningList() {
  const running = store.running.data.value ?? [];
  const sources = store.sourcesById.value;
  const zones = store.zonesById.value;
  return (
    <ul class="mt-3 flex flex-col gap-2">
      {running.map((item) => {
        const zone = zones.get(item.zoneId);
        const source = sources.get(item.sourceId);
        const name = zone?.name ?? 'Removed zone';
        return (
          <li key={item.zoneId} class="flex min-h-14 items-center gap-3">
            <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-light-fill text-label text-on-light tabular">
              {zone?.output}
            </span>
            <span class="min-w-0 flex-1 truncate text-subheading">{name}</span>
            {source ? (
              <SourceChip sourceId={source.id} name={source.name} colour={source.colour} />
            ) : null}
            <span class="text-heading tabular">
              {formatClock(remainingSec(item, store.nowSec.value))}
            </span>
            <button
              type="button"
              aria-label={`Stop ${name}`}
              onClick={() => void controller.stopZone(item.zoneId).catch(console.error)}
              class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            >
              <Square size={16} aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function WaitingNote() {
  const [open, setOpen] = useState(false);
  const queue = store.queue.data.value ?? [];
  const first = queue[0];
  if (!first) return null;
  const zone = store.zonesById.value.get(first.zoneId);
  return (
    <div class="mt-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        class="flex min-h-touch w-full cursor-pointer items-center gap-2 rounded-md border border-warning px-3 text-left text-label text-warning hover:bg-warning/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
      >
        <Hourglass size={16} aria-hidden class="shrink-0" />
        <span class="flex-1 truncate">
          {queue.length} waiting: {zone ? `${zone.output} ${zone.name}` : 'a removed zone'}
        </span>
        <ChevronDown
          size={18}
          aria-hidden
          class={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open ? <QueueList /> : null}
    </div>
  );
}

/**
 * What is running and waiting, and whether each water source is open.
 * On a phone it sits above the tab bar. Drag its handle up to open it and down to close it, or tap
 * the summary line. From tablet width up it is a card beside the zones, always open.
 */
export function StatusPanel() {
  const tablet = useIsTablet();
  const [expanded, setExpanded] = useState(false);
  /** While a finger is dragging: the height shown now. Otherwise null. */
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  /** The height of the running list and waiting note, measured, so the panel can animate to it. */
  const [fullHeight, setFullHeight] = useState(0);
  const content = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; startAt: number; startHeight: number } | null>(null);

  const runningCount = store.running.data.value?.length ?? 0;
  const waitingCount = store.queue.data.value?.length ?? 0;
  const busy = runningCount > 0;

  // The list grows and shrinks as zones start and stop, so measure again after every render.
  useEffect(() => {
    const measured = content.current?.scrollHeight ?? 0;
    if (measured !== fullHeight) setFullHeight(measured);
  });

  function onDragStart(e: PointerEvent): void {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const startHeight = expanded ? fullHeight : 0;
    drag.current = { startY: e.clientY, startAt: e.timeStamp, startHeight };
    setDragHeight(startHeight);
  }

  function onDragMove(e: PointerEvent): void {
    const d = drag.current;
    if (!d) return;
    setDragHeight(clamp(d.startHeight + (d.startY - e.clientY), 0, fullHeight));
  }

  function onDragEnd(e: PointerEvent): void {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const movedUp = d.startY - e.clientY;
    if (isTap(movedUp)) {
      setExpanded(!expanded);
    } else {
      const height = clamp(d.startHeight + movedUp, 0, fullHeight);
      setExpanded(settlesOpen(height, fullHeight, movedUp, e.timeStamp - d.startAt));
    }
    setDragHeight(null);
  }

  // On a phone the height is set here so it can follow the finger. On a tablet it is just natural.
  const contentHeight = tablet ? undefined : (dragHeight ?? (expanded ? fullHeight : 0));

  return (
    <aside
      aria-label="Water status"
      class="fixed inset-x-0 bottom-[calc(69px+env(safe-area-inset-bottom))] z-10 rounded-t-sheet border border-b-0 border-edge bg-green-shadow px-4 pt-0 pb-3 md:static md:rounded-lg md:border md:p-4"
    >
      <div class="mx-auto max-w-[880px] md:max-w-none">
        {/* The handle. Drag it up or down. A tap on it opens or closes the panel too. */}
        <div
          aria-hidden
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          class="-mx-4 flex cursor-grab touch-none justify-center py-3 active:cursor-grabbing md:hidden"
        >
          <div class="h-1 w-10 rounded-full bg-edge" />
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          class="flex min-h-touch w-full cursor-pointer items-center gap-3 text-left md:pointer-events-none md:cursor-default"
        >
          <span
            aria-hidden
            class={`size-2.5 shrink-0 rounded-full ${busy ? 'bg-recycled' : 'bg-text-muted'}`}
          />
          <span class="flex-1 text-heading">{statusSummary(runningCount, waitingCount)}</span>
          <ChevronDown
            size={20}
            aria-hidden
            class={`transition-transform md:hidden ${expanded ? '' : 'rotate-180'}`}
          />
        </button>

        <div
          style={contentHeight === undefined ? undefined : { height: `${contentHeight}px` }}
          class={`overflow-hidden md:overflow-visible ${
            dragHeight === null ? 'transition-[height] duration-200 ease-out' : ''
          }`}
        >
          <div ref={content} class="flow-root">
            <RunningList />
            <WaitingNote />
          </div>
        </div>
        <SourceStatusLine />
      </div>
    </aside>
  );
}
