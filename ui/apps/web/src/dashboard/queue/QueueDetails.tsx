// SPDX-License-Identifier: MIT
import { Clock, X } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { ApiError, type QueueItem } from '@irrigation/api';
import { Button, ButtonVariant, SourceChip } from '@irrigation/components';
import { controller } from '../../lib/controller';
import { store } from '../../store';
import { durationFigure } from '../model';
import { estimateQueue, queuePosition } from './queueModel';
import { clockTime } from '../startModel';

/** A waiting zone: which water, its place in the queue, how long it will run, and when. */
export function QueueDetails({ item, onClose }: { item: QueueItem; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const source = store.sourcesById.value.get(item.sourceId);
  const dualSource = store.settings.data.value?.dualSource ?? false;
  const queue = store.queue.data.value ?? [];
  const zone = store.controllerInfo.data.value?.timeZone.posix;
  const { position, of } = queuePosition(queue, item.id);
  const figure = durationFigure(item.durationSec);

  const settings = store.settings.data.value;
  const limits = store.limits.data.value;
  const estimate =
    settings && limits
      ? estimateQueue({
          nowSec: store.nowSec.value,
          running: store.running.data.value ?? [],
          queue,
          settings,
          overrideActive: store.override.data.value?.active ?? false,
          limits,
          sources: [...store.sourcesById.value.values()],
        }).find((e) => e.id === item.id)
      : undefined;

  async function remove(): Promise<void> {
    setBusy(true);
    setProblem(null);
    try {
      await controller.removeFromQueue(item.id);
      onClose();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Could not reach the controller.');
      setBusy(false);
    }
  }

  return (
    <div class="flex flex-col gap-4">
      <p class="flex items-center gap-2 text-label">
        {source ? (
          <SourceChip sourceId={source.id} name={source.name} colour={source.colour} />
        ) : null}
        {dualSource && source ? `Waiting in the queue on ${source.name}` : 'Waiting in the queue'}
      </p>

      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-md border border-edge bg-glass p-3">
          <p class="text-secondary text-text-muted">Position</p>
          <p class="text-display tabular">
            {position}
            <span class="ml-1 text-label text-text-muted">of {of}</span>
          </p>
        </div>
        <div class="rounded-md border border-edge bg-glass p-3">
          <p class="text-secondary text-text-muted">Will run for</p>
          <p class="text-display tabular">
            {figure.value}
            <span class="ml-1 text-label text-text-muted">{figure.unit}</span>
          </p>
        </div>
      </div>

      {estimate?.startAt !== undefined && estimate.endAt !== undefined ? (
        <p class="flex items-center gap-2 text-secondary text-text-muted">
          <Clock size={14} aria-hidden />
          Starts about {clockTime(estimate.startAt, zone)}, done about{' '}
          {clockTime(estimate.endAt, zone)}
        </p>
      ) : null}

      {problem ? (
        <p
          role="alert"
          class="rounded-md border border-error bg-error-bg px-3 py-2 text-body text-error"
        >
          {problem}
        </p>
      ) : null}

      <Button
        block
        variant={ButtonVariant.Remove}
        icon={X}
        disabled={busy || !store.online.value}
        onClick={() => void remove()}
      >
        Remove from queue
      </Button>
    </div>
  );
}
