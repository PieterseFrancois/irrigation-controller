// SPDX-License-Identifier: MIT
import { Hourglass, TriangleAlert } from 'lucide-preact';
import { SourceChip, ZoneRow } from '@irrigation/components';
import { LoadStatus, remainingSec, store } from '../store';
import {
  ZoneStateKind,
  formatClock,
  zoneSourceMark,
  zoneCaption,
  zoneState,
  type ZoneState,
} from './model';
import type { Source, Zone } from '@irrigation/api';

/** What goes on the right of a zone row. State is always a word or a figure, never colour alone. */
function Trailing({ state, mark }: { state: ZoneState; mark: Source | undefined }) {
  switch (state.kind) {
    case ZoneStateKind.Running:
      return (
        <span class="text-label text-recycled tabular">
          {formatClock(remainingSec(state.item, store.nowSec.value))}
        </span>
      );
    case ZoneStateKind.Queued:
      return (
        <span class="inline-flex items-center gap-1 text-caption text-warning">
          <Hourglass size={14} aria-hidden />
          Waiting
        </span>
      );
    case ZoneStateKind.Fault:
      return (
        <span class="inline-flex min-h-8 items-center gap-1 rounded-pill border border-error px-3 text-caption text-error">
          <TriangleAlert size={14} aria-hidden />
          Fault
        </span>
      );
    case ZoneStateKind.Idle: {
      return mark ? <SourceChip sourceId={mark.id} name={mark.name} colour={mark.colour} /> : null;
    }
  }
}

/** The list of zones, each with what it is doing now. Tapping an idle zone opens the start sheet. */
export function ZonesCard({
  onStart,
  selectedZoneId,
}: {
  onStart: (zone: Zone) => void;
  /** The zone whose start panel is open, marked in the list. */
  selectedZoneId?: number;
}) {
  const zones = store.zones.data.value;
  const running = store.running.data.value ?? [];
  const queue = store.queue.data.value ?? [];
  const alerts = store.alerts.data.value ?? [];
  const dualSource = store.settings.data.value?.dualSource ?? false;
  const sources = store.sourcesById.value;
  const lastStarts = store.lastStarts.data.value;

  return (
    <section class="rounded-lg border border-edge bg-glass p-4" aria-labelledby="zones-heading">
      <h2 id="zones-heading" class="text-subheading">
        Zones
      </h2>
      <p class="mb-3 text-secondary text-text-muted">Tap a zone to start it</p>

      {zones === undefined ? (
        <p class="py-6 text-center text-body text-text-muted">
          {store.zones.status.value === LoadStatus.Failed
            ? 'Could not load the zones.'
            : 'Loading zones'}
        </p>
      ) : zones.length === 0 ? (
        <p class="py-6 text-center text-body text-text-muted">
          No zones are set up yet. Add them in Settings.
        </p>
      ) : (
        <ul class="rounded-md bg-inset">
          {[...zones]
            .sort((a, b) => a.output - b.output)
            .map((zone) => {
              const state = zoneState(zone, running, queue, alerts);
              return (
                <li
                  key={zone.id}
                  aria-current={zone.id === selectedZoneId ? 'true' : undefined}
                  class={`border-t border-edge first:border-t-0 ${zone.id === selectedZoneId ? 'bg-glass' : ''}`}
                >
                  <ZoneRow
                    output={zone.output}
                    name={zone.name}
                    onClick={state.kind === ZoneStateKind.Idle ? () => onStart(zone) : undefined}
                    caption={zoneCaption(
                      zone,
                      state,
                      sources,
                      dualSource,
                      lastStarts?.get(zone.id),
                    )}
                    trailing={
                      <Trailing
                        state={state}
                        mark={zoneSourceMark(zone, sources, dualSource, lastStarts?.get(zone.id))}
                      />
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
