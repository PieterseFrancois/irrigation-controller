// SPDX-License-Identifier: MIT
import { Hourglass } from 'lucide-preact';
import {
  Button,
  ButtonSize,
  ButtonVariant,
  SegmentedSwitch,
  SourceChip,
  SwitchSize,
  ZoneRow,
} from '@irrigation/components';
import { useIsTablet } from '../lib/media';
import { useScrollFade } from '../lib/scrollFade';
import { useTwoColumns } from '../lib/useTwoColumns';
import { LoadStatus, remainingSec, store } from '../store';
import { MapLegend } from './MapLegend';
import { MapView, chooseView, chosenView, currentView } from './mapView';
import { NoMap } from './NoMap';
import { SetupCompact } from './SetupChecklist';
import { ZoneSearchBar } from './ZoneSearchBar';
import { clearSearch, searchFilter, searchQuery } from './zoneSearchState';
import { effectiveFilter, filterCounts, showSearch, visibleZones } from './zoneFilter';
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
  const tablet = useIsTablet();
  const mapPresent = store.siteMap.data.value?.present ?? false;
  const view = currentView(chosenView.value, mapPresent);
  const showingMap = view === MapView.Map;
  // Search and filters narrow the list only. The map always shows every placed zone.
  const searching = showSearch(
    store.settings.data.value?.searchAndFilters ?? 'Auto',
    zones?.length ?? 0,
  );
  const shown = !zones
    ? []
    : searching
      ? visibleZones(
          zones,
          searchQuery.value,
          effectiveFilter(
            searchFilter.value,
            filterCounts(zones, searchQuery.value, running, queue),
          ),
          running,
          queue,
        )
      : [...zones].sort((a, b) => a.output - b.output);

  const twoColumns = useTwoColumns(fade.ref, shown.length, tablet && !showingMap);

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
            {showingMap ? (
              mapPresent ? (
                'Select a zone to start it'
              ) : (
                'Not set up yet'
              )
            ) : (
              <>
                <span class="md:hidden">Tap a zone to start it</span>
                <span class="hidden md:inline">
                  Tap a zone to start it, see its run or its place in the queue
                </span>
              </>
            )}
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
          {searching ? <ZoneSearchBar zones={zones} running={running} queue={queue} /> : null}
          <div class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md bg-inset">
            <ul
              ref={fade.ref}
              onScroll={fade.onScroll}
              // From tablet width the zones run down the first column, then the second. The row
              // count is half the zones, rounded up.
              style={{ ...fade.style, '--rows': Math.max(1, Math.ceil(shown.length / 2)) }}
              class={`min-h-0 flex-1 overflow-x-hidden overflow-y-auto [scrollbar-color:rgb(255_255_255/0.28)_transparent] [scrollbar-width:thin] ${twoColumns ? 'grid grid-flow-col grid-cols-2 grid-rows-[repeat(var(--rows),auto)] content-start gap-x-2' : ''}`}
            >
              {shown.length === 0 ? (
                <li class="flex flex-col items-center gap-3 px-4 py-8 text-center md:col-span-2">
                  <p class="text-body text-text-muted">No zones match.</p>
                  <Button
                    variant={ButtonVariant.Ghost}
                    size={ButtonSize.Slim}
                    onClick={clearSearch}
                  >
                    Clear search
                  </Button>
                </li>
              ) : null}
              {shown.map((zone) => {
                const state = zoneState(zone, running, queue);
                return (
                  <li
                    key={zone.id}
                    aria-current={zone.id === selectedZoneId ? 'true' : undefined}
                    class={`border-b border-edge last:border-b-0 ${zone.id === selectedZoneId ? 'bg-glass' : ''}`}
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
                          mark={zoneSourceMark(zone, sources, dualSource, lastStarts?.get(zone.id))}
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
