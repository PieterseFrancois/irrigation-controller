// SPDX-License-Identifier: MIT
import { GripVertical, Minus, Plus } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { ApiError } from '@irrigation/api';
import {
  Button,
  ButtonSize,
  ButtonVariant,
  ReorderList,
  SourceChip,
  SourceChipSize,
} from '@irrigation/components';
import { controller } from '../lib/controller';
import { store } from '../store';
import { formatDuration } from './model';
import { maxZonesAtOnceAllowed } from './queueModel';

const roundButton =
  'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text disabled:cursor-not-allowed disabled:border-dashed disabled:text-text-muted disabled:hover:bg-transparent';

/** "Zones at once": the master cap, kept within what the valve supply and the zones allow. */
function ZonesAtOnceStepper() {
  const settings = store.settings.data.value;
  const limits = store.limits.data.value;
  const [problem, setProblem] = useState<string | null>(null);
  if (!settings || !limits) return null;
  const max = maxZonesAtOnceAllowed(store.zones.data.value?.length ?? 0, limits);

  async function change(next: number): Promise<void> {
    if (!settings) return;
    setProblem(null);
    try {
      await controller.updateSettings({ maxZonesAtOnce: next }, settings.rev);
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Could not reach the controller.');
    }
  }

  return (
    <div class="border-t border-edge pt-3">
      <div class="flex items-center justify-between gap-3">
        <p class="text-label">Zones at once</p>
        <div class="flex items-center gap-3">
          <button
            type="button"
            aria-label="Fewer zones at once"
            disabled={settings.maxZonesAtOnce <= 1 || !store.online.value}
            onClick={() => void change(settings.maxZonesAtOnce - 1)}
            class={roundButton}
          >
            <Minus size={18} aria-hidden />
          </button>
          <span class="min-w-6 text-center text-heading tabular" aria-live="polite">
            {settings.maxZonesAtOnce}
          </span>
          <button
            type="button"
            aria-label="More zones at once"
            disabled={settings.maxZonesAtOnce >= max || !store.online.value}
            onClick={() => void change(settings.maxZonesAtOnce + 1)}
            class={roundButton}
          >
            <Plus size={18} aria-hidden />
          </button>
        </div>
      </div>
      {settings.maxZonesAtOnce >= max ? (
        <p class="mt-2 text-secondary text-text-muted">
          The most this controller can run at once is {max}.
        </p>
      ) : null}
      {problem ? <p class="mt-2 text-secondary text-error">{problem}</p> : null}
    </div>
  );
}

/** The waiting zones in order, each with a way to remove it, and the zones at once stepper. */
export function QueueList() {
  const queue = store.queue.data.value ?? [];
  const zones = store.zonesById.value;
  const sources = store.sourcesById.value;
  const dualSource = store.settings.data.value?.dualSource ?? false;

  return (
    <div class="mt-2 rounded-md border border-edge bg-glass p-3">
      {queue.length > 1 ? (
        <p class="mb-3 text-secondary text-text-muted">
          Hold a row, then drag to reorder. With a keyboard, use Alt and the up or down arrow.
        </p>
      ) : null}
      <ReorderList
        label="Waiting zones, in order"
        disabled={!store.online.value}
        items={queue}
        itemKey={(item) => item.id}
        onReorder={(keys) => controller.reorderQueue(keys as number[])}
        renderItem={(item, { index }) => {
          const zone = zones.get(item.zoneId);
          const source = sources.get(item.sourceId);
          return (
            <div class="flex items-center gap-3">
              {queue.length > 1 ? (
                <GripVertical size={18} aria-hidden class="shrink-0 text-text-muted" />
              ) : null}
              <span
                aria-hidden
                class="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-text-muted text-label tabular"
              >
                {index + 1}
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-subheading">
                  {zone ? `${zone.output} ${zone.name}` : 'Removed zone'}
                </span>
                <span class="mt-1 flex items-center gap-2 text-secondary text-text-muted">
                  {dualSource && source ? (
                    <SourceChip
                      sourceId={source.id}
                      name={source.name}
                      colour={source.colour}
                      size={SourceChipSize.Small}
                    />
                  ) : null}
                  <span class="min-w-0 truncate leading-none">
                    {dualSource && source ? `${source.name}, ` : ''}
                    {formatDuration(item.durationSec)}
                  </span>
                </span>
              </span>
              <Button
                variant={ButtonVariant.Remove}
                size={ButtonSize.Slim}
                disabled={!store.online.value}
                onClick={() => void controller.removeFromQueue(item.id).catch(console.error)}
              >
                Remove
              </Button>
            </div>
          );
        }}
      />
      <div class="mt-3">
        <ZonesAtOnceStepper />
      </div>
    </div>
  );
}
