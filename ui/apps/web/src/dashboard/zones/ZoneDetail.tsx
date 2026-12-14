// SPDX-License-Identifier: MIT
import { X } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import type { Zone } from '@irrigation/api';
import { Sheet } from '@irrigation/components';
import { store } from '../../store';
import { QueueDetails } from '../queue/QueueDetails';
import { RunDetails } from '../status/RunDetails';
import { StartForm } from './StartForm';
import { ZoneStateKind, allowedWaterLabel, zoneState } from '../model';

/** The number tile that names a zone at the top of its sheet or panel. */
function ZoneTile({ output }: { output: number }) {
  return (
    <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-light-fill text-subheading text-on-light tabular">
      {output}
    </span>
  );
}

/** What water a zone may use, as the line under its name. */
function useAllowedWater(zone: Zone | null): string | undefined {
  const dualSource = store.settings.data.value?.dualSource ?? false;
  return zone ? allowedWaterLabel(zone, store.sourcesById.value, dualSource) : undefined;
}

/**
 * What a tapped zone shows, which follows what the zone is doing right now: the start form for an
 * idle zone, the run details for a running one, the queue details for a waiting one. If the zone starts or finishes while it is open,
 * it changes on its own.
 */
function ZoneContent({ zone, onClose }: { zone: Zone; onClose: () => void }) {
  const state = zoneState(zone, store.running.data.value ?? [], store.queue.data.value ?? []);
  if (state.kind === ZoneStateKind.Running) {
    return <RunDetails zone={zone} item={state.item} onClose={onClose} />;
  }
  if (state.kind === ZoneStateKind.Queued) {
    return <QueueDetails item={state.item} onClose={onClose} />;
  }
  return <StartForm key={zone.id} zone={zone} onClose={onClose} />;
}

/** On a phone: opens from the bottom when a zone is tapped. */
export function ZoneSheet({ zone, onClose }: { zone: Zone | null; onClose: () => void }) {
  const subtitle = useAllowedWater(zone);
  return (
    <Sheet
      open={zone !== null}
      onClose={onClose}
      title={zone?.name ?? ''}
      subtitle={subtitle}
      lead={zone ? <ZoneTile output={zone.output} /> : undefined}
    >
      {zone ? <ZoneContent key={zone.id} zone={zone} onClose={onClose} /> : null}
    </Sheet>
  );
}

/**
 * From tablet width up: the same content in the right hand panel, in place of the status panel.
 * In portrait it sits below the list instead, and the list shrinks to make room. Tapping another
 * zone switches it to that zone. Closing it, or finishing, brings the status back.
 */
export function ZonePanel({
  zone,
  onClose,
  notice,
}: {
  zone: Zone;
  onClose: () => void;
  /** Something that belongs at the top of the card, such as the next schedule. */
  notice?: ComponentChildren;
}) {
  const subtitle = useAllowedWater(zone);
  return (
    <aside
      aria-label={zone.name}
      // The page is as tall as the screen, so a panel taller than its space scrolls inside itself.
      class="min-h-0 overflow-y-auto rounded-lg border border-edge bg-green-shadow [scrollbar-color:rgb(255_255_255/0.28)_transparent] [scrollbar-width:thin]"
    >
      {/* The header below has its own top padding, so the reminder needs no gap under it. */}
      {notice ? <div class="px-4 pt-4 empty:hidden [&>section]:mb-0">{notice}</div> : null}
      {/* The zone's number, name and the close button stay in view while the rest scrolls. */}
      <div class="sticky top-0 z-10 flex items-center gap-3 bg-green-shadow px-4 pt-4 pb-4">
        <ZoneTile output={zone.output} />
        <div class="min-w-0 flex-1">
          <h2 class="truncate text-heading">{zone.name}</h2>
          {subtitle ? <p class="truncate text-secondary text-text-muted">{subtitle}</p> : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          <X size={18} aria-hidden />
        </button>
      </div>
      <div class="px-4 pb-4">
        <ZoneContent key={zone.id} zone={zone} onClose={onClose} />
      </div>
    </aside>
  );
}
