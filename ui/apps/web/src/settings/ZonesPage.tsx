// SPDX-License-Identifier: MIT
import { Plus } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { AllowedWater, type Zone } from '@irrigation/api';
import { SearchField, SourceIcon } from '@irrigation/components';
import { matchesSearch } from '../dashboard/zones/zoneFilter';
import { restrictedSource } from '../dashboard/model';
import { useIsTablet } from '../lib/media';
import { useScrollFade } from '../lib/scrollFade';
import { settingsPath } from '../lib/settingsRoute';
import { store } from '../store';
import { AddZoneForm, AddZoneSheet } from './AddZoneSheet';
import { EditZoneForm, EditZoneSheet } from './EditZoneSheet';
import { freeOutputs, zoneOutputLabel } from './model';

/** "Mains only", with the source's icon and colour, or nothing for a zone that may use either. */
function WaterTag({ zone }: { zone: Zone }) {
  if (zone.allowedWater === AllowedWater.Either || !store.settings.data.value?.dualSource) {
    return null;
  }
  const source = restrictedSource(zone, store.sourcesById.value);
  if (!source) return null;
  return (
    <span
      style={{ color: source.colour }}
      class="inline-flex shrink-0 items-center gap-1 text-caption"
    >
      <SourceIcon name={source.icon} size={14} />
      {source.name} only
    </span>
  );
}

/** The right of the page's title: how many outputs have a zone. Hidden on a phone, which has room under it. */
export function ZonesHeaderNote() {
  const outputs = store.outputs.data.value;
  if (!outputs) return null;
  return (
    <span class="hidden shrink-0 text-secondary text-text-muted md:inline">
      {zoneOutputLabel(outputs)}
    </span>
  );
}

type Selection = { kind: 'none' } | { kind: 'zone'; id: number } | { kind: 'new' };

/**
 * Every zone with its output number, and the way to add one. On a phone a tap opens the zone in a
 * sheet. On a tablet the zone opens in a panel beside the list, or below it when held upright, so
 * the list stays in view.
 */
export function ZonesPage() {
  const tablet = useIsTablet();
  const fade = useScrollFade<HTMLUListElement>();
  const zones = store.zones.data.value;
  const outputs = store.outputs.data.value ?? [];
  const searching = store.settings.data.value?.searchAndFilters ?? false;
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState<Selection>({ kind: 'none' });
  const [sheetZone, setSheetZone] = useState<Zone | null>(null);
  const [sheetAdding, setSheetAdding] = useState(false);
  const [added, setAdded] = useState<Zone | undefined>();
  const noneFree = freeOutputs(outputs).length === 0;
  const online = store.online.value;

  const shown = [...(zones ?? [])]
    .filter((z) => !searching || matchesSearch(z, query))
    .sort((a, b) => a.output - b.output);
  const selectedZone =
    selection.kind === 'zone' ? zones?.find((z) => z.id === selection.id) : undefined;

  function open(zone: Zone): void {
    if (tablet) setSelection({ kind: 'zone', id: zone.id });
    else setSheetZone(zone);
  }
  function add(): void {
    if (tablet) setSelection({ kind: 'new' });
    else setSheetAdding(true);
  }

  const list = (
    <div class="flex min-h-0 flex-col md:flex-1">
      {searching ? (
        <div class="mb-3">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={tablet ? 'Find a zone by number or name' : 'Find a zone'}
            label="Search zones"
            slim={!tablet}
          />
        </div>
      ) : null}

      {zones === undefined ? (
        <p class="py-6 text-center text-body text-text-muted">Loading zones</p>
      ) : (
        // The box holds the border and the dark ground, so the rows can fade at the top and
        // bottom edge, where more of the list is hidden, without the box fading with them.
        <div class="flex max-h-[60dvh] min-h-0 flex-col overflow-hidden rounded-lg border border-edge bg-inset md:max-h-none md:flex-1">
          <ul
            ref={fade.ref}
            onScroll={fade.onScroll}
            style={fade.style}
            class="min-h-0 flex-1 divide-y divide-edge overflow-y-auto px-4 [scrollbar-color:rgb(255_255_255/0.28)_transparent] [scrollbar-width:thin]"
          >
            {shown.length === 0 ? (
              <li class="py-6 text-center text-body text-text-muted">
                {zones.length === 0 ? 'No zones yet.' : 'No zones match.'}
              </li>
            ) : null}
            {shown.map((zone) => {
              const selected = selection.kind === 'zone' && selection.id === zone.id;
              return (
                <li
                  key={zone.id}
                  class={
                    selected
                      ? '-mx-4 bg-glass px-4 shadow-[inset_4px_0_0_var(--color-recycled)]'
                      : ''
                  }
                >
                  <button
                    type="button"
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => open(zone)}
                    class="flex min-h-16 w-full cursor-pointer items-center gap-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
                  >
                    <span class="w-8 shrink-0 text-subheading tabular">{zone.output}</span>
                    <span class="min-w-0 flex-1 truncate text-subheading">{zone.name}</span>
                    <WaterTag zone={zone} />
                    <span aria-hidden class="shrink-0 text-text-muted">
                      ›
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <button
        type="button"
        disabled={noneFree || !online}
        onClick={add}
        class="mt-3 flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-edge text-label hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent"
      >
        <Plus size={18} aria-hidden />
        {noneFree ? 'Every output is in use' : 'Add a zone'}
      </button>
    </div>
  );

  return (
    <>
      <p class="mb-4 text-secondary text-text-muted md:hidden">
        The number is the output the solenoid is wired to. It cannot change, and numbers can skip.
      </p>

      {tablet ? (
        <div class="flex min-h-0 flex-1 flex-col gap-4 landscape:grid landscape:grid-cols-2 landscape:grid-rows-[minmax(0,1fr)]">
          {list}
          <section
            aria-label="Zone details"
            class="shrink-0 overflow-y-auto rounded-lg border border-edge bg-glass p-4 landscape:max-h-full landscape:self-start"
          >
            {selection.kind === 'new' ? (
              <>
                <h2 class="mb-4 text-heading">Add a zone</h2>
                <AddZoneForm
                  key="new"
                  onDone={(zone) => {
                    setSelection({ kind: 'none' });
                    setAdded(zone);
                  }}
                />
              </>
            ) : selectedZone ? (
              <>
                <h2 class="mb-4 text-heading">Edit zone</h2>
                <EditZoneForm
                  key={selectedZone.id}
                  zone={selectedZone}
                  closeOnSave={false}
                  onDone={() => setSelection({ kind: 'none' })}
                />
              </>
            ) : (
              <p class="py-8 text-center text-body text-text-muted">
                Choose a zone to edit it, or add a new one.
              </p>
            )}
          </section>
        </div>
      ) : (
        <>
          {list}
          <AddZoneSheet
            open={sheetAdding}
            onClose={(zone) => {
              setSheetAdding(false);
              if (zone) setAdded(zone);
            }}
          />
          <EditZoneSheet zone={sheetZone} onClose={() => setSheetZone(null)} />
        </>
      )}
      <ZoneAddedToast zone={added} onDismiss={() => setAdded(undefined)} />
    </>
  );
}

/** How long the "Zone added" line stays before it goes by itself. */
const TOAST_MS = 8000;

/**
 * After a zone is added to a controller that has a site map: it is not on the map yet, and Place now
 * opens the editor. It goes by itself after a few seconds.
 */
function ZoneAddedToast({ zone, onDismiss }: { zone: Zone | undefined; onDismiss: () => void }) {
  const hasMap = store.siteMap.data.value?.present === true;
  useEffect(() => {
    if (!zone) return;
    const timer = setTimeout(onDismiss, TOAST_MS);
    return () => clearTimeout(timer);
  }, [zone]);
  if (!zone || !hasMap) return null;
  return (
    <div
      role="status"
      class="fixed inset-x-4 bottom-[calc(69px+16px+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-md items-center justify-between gap-3 rounded-pill bg-light-fill px-5 py-3 text-on-light shadow-dialog"
    >
      <span class="text-label">Zone {zone.output} added, not on the map yet</span>
      <a
        href={settingsPath.map}
        class="inline-flex min-h-touch shrink-0 items-center text-label underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-light"
      >
        Place now
      </a>
    </div>
  );
}
