// SPDX-License-Identifier: MIT
import { Hourglass } from 'lucide-preact';
import { SegmentedSwitch, SourceChip, SwitchSize, ZoneRow } from '@irrigation/components';
import { useScrollFade } from '../lib/scrollFade';
import { LoadStatus, remainingSec, store } from '../store';
import { MapLegend } from './MapLegend';
import { MapView, chooseView, chosenView, currentView } from './mapView';
import { NoMap } from './NoMap';
import { SetupCompact } from './SetupChecklist';
import { SiteMap } from './SiteMap';
import { hideSetup, setupHidden } from './setupState';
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
function Trailing({
  state,
  mark,
  runSource,
}: {
  state: ZoneState;
  mark: Source | undefined;
  /** With two sources, the source a running zone is using, shown beside its time. */
  runSource: Source | undefined;
}) {
  switch (state.kind) {
    case ZoneStateKind.Running:
      return (
        <span class="inline-flex items-center gap-2">
          <span class="text-label text-recycled tabular">
            {formatClock(remainingSec(state.item, store.nowSec.value))}
          </span>
          {runSource ? (
            <SourceChip sourceId={runSource.id} name={runSource.name} colour={runSource.colour} />
          ) : null}
        </span>
      );
    case ZoneStateKind.Queued:
      return (
        <span class="inline-flex items-center gap-1 text-caption text-warning">
          <Hourglass size={14} aria-hidden />
          <span class="max-md:sr-only">Waiting</span>
        </span>
      );
    case ZoneStateKind.Idle: {
      return mark ? <SourceChip sourceId={mark.id} name={mark.name} colour={mark.colour} /> : null;
    }
  }
}

/** The list of zones, each with what it is doing now. Tapping a zone opens the start form for an idle one, the run details for a running one, and the queue details for a waiting one. */
export function ZonesCard({
  onSelect,
  selectedZoneId,
}: {
  onSelect: (zone: Zone) => void;
  /** The zone whose sheet or panel is open, marked in the list. */
  selectedZoneId?: number;
}) {
  const zones = store.zones.data.value;
  const running = store.running.data.value ?? [];
  const queue = store.queue.data.value ?? [];
  const dualSource = store.settings.data.value?.dualSource ?? false;
  const sources = store.sourcesById.value;
  const lastStarts = store.lastStarts.data.value;
  const fade = useScrollFade<HTMLUListElement>();
  const mapPresent = store.siteMap.data.value?.present ?? false;
  const view = currentView(chosenView.value, mapPresent);
  const showingMap = view === MapView.Map;

  return (
    <section
      class="flex min-h-0 flex-1 flex-col rounded-lg border border-edge bg-glass p-4"
      aria-labelledby="zones-heading"
    >
      <div class="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 id="zones-heading" class="text-subheading">
            {showingMap ? 'Site map' : 'Zones'}
          </h2>
          <p class="text-secondary text-text-muted">
            {showingMap
              ? mapPresent
                ? 'Select a zone to start it'
                : 'Not set up yet'
              : 'Tap a zone to start it, see its run or its place in the queue'}
          </p>
        </div>
        {zones && zones.length > 0 ? (
          <SegmentedSwitch
            label="Zone view"
            size={SwitchSize.Slim}
            value={view}
            onChange={chooseView}
            options={[
              { value: MapView.Map, label: 'Map' },
              { value: MapView.List, label: 'List' },
            ]}
          />
        ) : null}
      </div>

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
      ) : showingMap ? (
        mapPresent ? (
          // The map is laid out inside this box, not by it, so it can measure the room it has.
          // The key sits on the box, so it takes no room of its own.
          <div class="relative min-h-0 flex-1 rounded-md bg-inset">
            <div class="absolute inset-1.5">
              <SiteMap onSelect={onSelect} selectedZoneId={selectedZoneId} />
            </div>
            <MapLegend />
          </div>
        ) : (
          <NoMap />
        )
      ) : (
        <>
          {setupHidden.value ? null : <SetupCompact onHide={hideSetup} />}
          <div class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md bg-inset">
            <ul
              ref={fade.ref}
              onScroll={fade.onScroll}
              style={fade.style}
              class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-color:rgb(255_255_255/0.28)_transparent] [scrollbar-width:thin]"
            >
              {[...zones]
                .sort((a, b) => a.output - b.output)
                .map((zone) => {
                  const state = zoneState(zone, running, queue);
                  return (
                    <li
                      key={zone.id}
                      aria-current={zone.id === selectedZoneId ? 'true' : undefined}
                      class={`border-t border-edge first:border-t-0 ${zone.id === selectedZoneId ? 'bg-glass' : ''}`}
                    >
                      <ZoneRow
                        output={zone.output}
                        name={zone.name}
                        onClick={() => onSelect(zone)}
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
                            runSource={
                              dualSource && state.kind === ZoneStateKind.Running
                                ? sources.get(state.item.sourceId)
                                : undefined
                            }
                            mark={zoneSourceMark(
                              zone,
                              sources,
                              dualSource,
                              lastStarts?.get(zone.id),
                            )}
                          />
                        }
                      />
                    </li>
                  );
                })}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
