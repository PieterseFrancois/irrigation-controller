// SPDX-License-Identifier: MIT
import type { ComponentChildren } from 'preact';
import { ChevronDown, Circle, Hourglass, Square } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { SourceChip, SourceIcon } from '@irrigation/components';
import { SourceState } from '@irrigation/api';
import { controller } from '../../lib/controller';
import { useIsTablet } from '../../lib/media';
import { remainingSec, store } from '../../store';
import { formatClock, statusSummary } from '../model';
import { QueueList } from '../queue/QueueList';
import { clamp, isTap, settlesOpen } from './panelDrag';

/**
 * One item per water source: its icon, its name and whether it is open. Open is in the source's own
 * colour and bold, closed is quiet, and the word is always there so colour is never the only sign.
 */
function SourceStatusLine() {
  const states = store.sourceStatus.data.value ?? [];
  return (
    <ul class="flex items-center justify-between gap-3 pt-3 text-secondary">
      {store.activeSources.value.map((source) => {
        const open = states.find((s) => s.id === source.id)?.state === SourceState.Open;
        return (
          <li
            key={source.id}
            style={open ? { color: source.colour } : undefined}
            class={`flex items-center gap-2 ${open ? 'text-label' : ''}`}
          >
            <SourceIcon name={source.icon} size={16} />
            <span class={open ? undefined : 'text-label'}>{source.name}</span>
            <span class={open ? undefined : 'text-text-muted'}>{open ? 'open' : 'closed'}</span>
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
      {running.length === 0 ? (
        <li class="hidden min-h-14 items-center gap-3 rounded-md border border-dashed border-edge px-4 md:flex">
          <Circle size={16} aria-hidden class="shrink-0" />
          <span class="text-subheading">Nothing running</span>
        </li>
      ) : null}
      {running.map((item) => {
        const zone = zones.get(item.zoneId);
        const source = sources.get(item.sourceId);
        const name = zone?.name ?? 'Removed zone';
        return (
          <li key={item.zoneId} class="flex min-h-14 items-center gap-3">
            <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-light-fill text-label text-on-light tabular">
              {zone?.output}
            </span>
            <span class="min-w-0 flex-1 text-subheading md:leading-tight">{name}</span>
            {source ? (
              <SourceChip sourceId={source.id} name={source.name} colour={source.colour} />
            ) : null}
            <span class="min-w-[5ch] text-right text-heading tabular">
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
export function StatusPanel({ notice }: { notice?: ComponentChildren }) {
  const tablet = useIsTablet();
  const [expanded, setExpanded] = useState(false);
  /** While a finger is dragging: the height shown now. Otherwise null. */
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  /** The height of the running list and waiting note, measured, so the panel can animate to it. */
  const [fullHeight, setFullHeight] = useState(0);
  const content = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  /** How tall the panel is when closed, so the page can leave exactly that much room under the cards. */
  const [closedHeight, setClosedHeight] = useState(0);
  const drag = useRef<{ startY: number; startAt: number; startHeight: number } | null>(null);

  const runningCount = store.running.data.value?.length ?? 0;
  const waitingCount = store.queue.data.value?.length ?? 0;
  const busy = runningCount > 0;
  const maxAtOnce = store.settings.data.value?.maxZonesAtOnce ?? 1;

  /** The panel's height without its running list, as it really is now (it may be mid-animation). */
  function measureClosed(): void {
    const closed = (panel.current?.offsetHeight ?? 0) - (wrap.current?.offsetHeight ?? 0);
    setClosedHeight((c) => (c === closed ? c : closed));
  }

  // Fonts loading or the window resizing change the height without a render, so watch it too.
  useEffect(() => {
    const el = panel.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measureClosed);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // The list grows and shrinks as zones start and stop, so measure again after every render.
  useEffect(() => {
    const measured = content.current?.scrollHeight ?? 0;
    if (measured !== fullHeight) setFullHeight(measured);
    measureClosed();
  });

  // The waiting list opens and closes inside a child, which does not render this panel again, so
  // watch the content itself. Without this the panel keeps its old height and clips the queue.
  useEffect(() => {
    const el = content.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const measured = el.scrollHeight;
      setFullHeight((h) => (h === measured ? h : measured));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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
    <>
      <aside
        ref={panel}
        aria-label="Water status"
        class="fixed inset-x-0 bottom-[calc(69px+env(safe-area-inset-bottom))] z-10 rounded-t-sheet border border-b-0 border-edge bg-green-shadow px-4 pt-0 pb-3 md:static md:min-h-0 md:rounded-lg md:border md:p-4 md:landscape:self-stretch"
      >
        <div class="mx-auto flex max-w-[880px] flex-col md:h-full md:max-w-none">
          {/* Something that belongs at the top of the card, such as the next schedule. */}
          {notice}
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
            class="flex min-h-touch w-full cursor-pointer items-center gap-3 text-left md:hidden"
          >
            {expanded ? (
              <span class="flex flex-1 items-baseline gap-2">
                <span class="text-heading">Running now</span>
                <span class="text-secondary text-text-muted">
                  {runningCount} of {maxAtOnce}
                </span>
              </span>
            ) : (
              <>
                <span
                  aria-hidden
                  class={`size-2.5 shrink-0 rounded-full ${busy ? 'bg-recycled' : 'bg-text-muted'}`}
                />
                <span class="flex-1 text-heading">{statusSummary(runningCount, waitingCount)}</span>
              </>
            )}
            <ChevronDown
              size={20}
              aria-hidden
              class={`transition-transform md:hidden ${expanded ? '' : 'rotate-180'}`}
            />
          </button>

          <div class="hidden items-baseline justify-between gap-3 md:flex">
            <h2 class="text-heading">Running now</h2>
            <span class="text-secondary text-text-muted">
              {runningCount} running, max {maxAtOnce}
            </span>
          </div>

          <div
            ref={wrap}
            style={contentHeight === undefined ? undefined : { height: `${contentHeight}px` }}
            // From tablet width the running list and the queue scroll inside the card, between the fixed
            // header and the water line, when there are more of them than room.
            class={`max-h-[55dvh] overflow-x-hidden overflow-y-auto md:max-h-none md:min-h-0 md:flex-1 md:[scrollbar-color:rgb(255_255_255/0.28)_transparent] md:[scrollbar-width:thin] ${
              dragHeight === null ? 'transition-[height] duration-200 ease-out' : ''
            }`}
          >
            <div ref={content} class="flow-root">
              <RunningList />
              <WaitingNote />
            </div>
          </div>
          <div class="md:mt-auto">
            <SourceStatusLine />
          </div>
        </div>
      </aside>
      {/* Room under the cards for the closed panel that floats above the tab bar on a phone.
        The 12 px is the gap the page layout already adds above this spacer. */}
      <div
        aria-hidden
        class="shrink-0 md:hidden"
        style={{ height: `${Math.max(0, closedHeight - 12)}px` }}
      />
    </>
  );
}
