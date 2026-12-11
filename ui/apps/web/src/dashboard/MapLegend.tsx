// SPDX-License-Identifier: MIT
import { Info } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { SourceChip } from '@irrigation/components';
import { store } from '../store';

/** A small sample of one look on the map: a short outline, drawn the way the map draws it. */
function Swatch({ class: className }: { class: string }) {
  return <span aria-hidden class={`inline-block h-4 w-6 shrink-0 rounded-chip ${className}`} />;
}

/**
 * On the map: an info button in the bottom right corner that opens a legend of what the shapes mean. The words are
 * always there, so no look depends on colour or line style alone.
 */
export function MapLegend() {
  const [open, setOpen] = useState(false);
  const dualSource = store.settings.data.value?.dualSource ?? false;
  return (
    <div class="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex flex-col items-end gap-1">
      {open ? (
        <ul
          id="map-legend"
          class="pointer-events-auto flex w-full flex-wrap items-center justify-center gap-x-5 gap-y-2 rounded-md border border-edge bg-green-shadow/95 p-3 text-secondary text-text-muted"
        >
          {dualSource ? (
            <>
              <li class="flex items-center gap-2">
                <Swatch class="border-2 border-text-muted" />
                Either source
              </li>
              <li class="flex items-center gap-2">
                <Swatch class="border-2 border-dashed border-text-muted" />
                One source only
              </li>
            </>
          ) : null}
          <li class="flex items-center gap-2">
            <Swatch class="border-2 border-light-fill bg-light-fill" />
            Running
          </li>
          <li class="flex items-center gap-2">
            <Swatch class="border-2 border-warning bg-warning-bg" />
            Queued
          </li>
          {dualSource
            ? store.activeSources.value.map((source) => (
                <li key={source.id} class="flex items-center gap-2">
                  <SourceChip sourceId={source.id} name={source.name} colour={source.colour} />
                  {source.name}
                </li>
              ))
            : null}
        </ul>
      ) : null}
      {/* A small button with a 44 px target around it, so it covers little of the map. */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls="map-legend"
        aria-label={open ? 'Hide the key to the map' : 'Show the key to the map'}
        onClick={() => setOpen(!open)}
        class="pointer-events-auto relative inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-inset text-text-muted before:absolute before:-inset-2 before:content-[''] hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
      >
        <Info size={18} aria-hidden />
      </button>
    </div>
  );
}
