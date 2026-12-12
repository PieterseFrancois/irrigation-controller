// SPDX-License-Identifier: MIT
import { Plus } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { AllowedWater, type Zone } from '@irrigation/api';
import { SourceIcon } from '@irrigation/components';
import { restrictedSource } from '../dashboard/model';
import { store } from '../store';
import { AddZoneSheet } from './AddZoneSheet';
import { EditZoneSheet } from './EditZoneSheet';
import { freeOutputs } from './model';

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

/** Every zone with its output number, and the way to add one. A tap opens it for editing. */
export function ZonesPage() {
  const zones = store.zones.data.value;
  const outputs = store.outputs.data.value ?? [];
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Zone | null>(null);
  const noneFree = freeOutputs(outputs).length === 0;

  return (
    <>
      <p class="mb-4 text-secondary text-text-muted">
        The number is the output the solenoid is wired to. It cannot change, and numbers can skip.
      </p>

      {zones === undefined ? (
        <p class="py-6 text-center text-body text-text-muted">Loading zones</p>
      ) : (
        <ul class="divide-y divide-edge rounded-lg border border-edge bg-glass px-4">
          {zones.length === 0 ? (
            <li class="py-6 text-center text-body text-text-muted">No zones yet.</li>
          ) : null}
          {[...zones]
            .sort((a, b) => a.output - b.output)
            .map((zone) => (
              <li key={zone.id}>
                <button
                  type="button"
                  onClick={() => setEditing(zone)}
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
            ))}
        </ul>
      )}

      <button
        type="button"
        disabled={noneFree || !store.online.value}
        onClick={() => setAdding(true)}
        class="mt-4 flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-edge text-label hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent"
      >
        <Plus size={18} aria-hidden />
        {noneFree ? 'Every output is in use' : 'Add a zone'}
      </button>

      <AddZoneSheet open={adding} onClose={() => setAdding(false)} />
      <EditZoneSheet zone={editing} onClose={() => setEditing(null)} />
    </>
  );
}
