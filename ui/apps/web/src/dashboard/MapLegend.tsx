// SPDX-License-Identifier: MIT
import { Info } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { store } from '../store';

/** One line of the key: a small sample drawn the way the map draws it, and its words. */
function Entry({ swatch, children }: { swatch: string; children: ComponentChildren }) {
  return (
    <li class="flex items-center gap-2">
      <span aria-hidden class={`h-3.5 w-5 shrink-0 rounded-chip border-2 ${swatch}`} />
      {children}
    </li>
  );
}

/**
 * On the map: an info button in the bottom right corner that opens a short key. With two sources
 * it has two columns, the outline (which water a zone may use) and the state (what it is doing).
 * With one source only the state column is needed. The words are always there, so no look depends
 * on colour or line style alone.
 */
export function MapLegend() {
  const [open, setOpen] = useState(false);
  const dualSource = store.settings.data.value?.dualSource ?? false;
  return (
    <div class="pointer-events-none absolute inset-x-1.5 bottom-1.5 flex flex-col items-end gap-1">
      {open ? (
        <div
          id="map-legend"
          class="pointer-events-auto flex w-full justify-center gap-x-8 rounded-md border border-edge bg-green-shadow/95 px-4 py-3 text-secondary text-text-muted"
        >
          {dualSource ? (
            <ul class="flex flex-col gap-1.5">
              <Entry swatch="border-text-muted">Either source</Entry>
              <Entry swatch="border-dashed border-text-muted">One source only</Entry>
            </ul>
          ) : null}
          <ul class="flex flex-col gap-1.5">
            {dualSource ? (
              // A filled shape is running, in its source's own colour. The source's name is enough on
              // screen, and a screen reader also hears "Running on".
              store.activeSources.value.map((source) => (
                <li key={source.id} class="flex items-center gap-2">
                  <span
                    aria-hidden
                    style={{ backgroundColor: source.colour, borderColor: source.colour }}
                    class="h-3.5 w-5 shrink-0 rounded-chip border-2"
                  />
                  <span class="sr-only">Running on </span>
                  {source.name}
                </li>
              ))
            ) : (
              <Entry swatch="border-light-fill bg-light-fill">Running</Entry>
            )}
            <Entry swatch="border-warning bg-warning-bg">Queued</Entry>
          </ul>
        </div>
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
