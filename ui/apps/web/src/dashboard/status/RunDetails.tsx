// SPDX-License-Identifier: MIT
import { Square } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { ApiError, type RunningItem, type Zone } from '@irrigation/api';
import { Button, ButtonVariant, SourceChip } from '@irrigation/components';
import { controller } from '../../lib/controller';
import { remainingSec, store } from '../../store';
import { runProgress, splitClock } from '../model';

/** A running zone: which water, the time left, how far through it is, and a way to stop it. */
export function RunDetails({
  zone,
  item,
  onClose,
}: {
  zone: Zone;
  item: RunningItem;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const source = store.sourcesById.value.get(item.sourceId);
  const dualSource = store.settings.data.value?.dualSource ?? false;
  const left = splitClock(remainingSec(item, store.nowSec.value));
  const done = runProgress(item, store.nowSec.value);

  async function stop(): Promise<void> {
    setBusy(true);
    setProblem(null);
    try {
      await controller.stopZone(zone.id);
      onClose();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Could not reach the controller.');
      setBusy(false);
    }
  }

  return (
    <div class="flex flex-col gap-5">
      {source ? (
        <p class="flex items-center justify-center gap-2 text-label">
          <SourceChip sourceId={source.id} name={source.name} colour={source.colour} />
          {dualSource ? `Running on ${source.name}` : 'Running'}
        </p>
      ) : null}

      <div class="text-center">
        <p class="text-overline text-text-muted uppercase">Time left</p>
        <p class="mt-2 text-hero tabular" aria-live="off">
          {left.min > 0 ? (
            <>
              {left.min}
              <span class="mr-3 ml-1 text-label text-text-muted">min</span>
            </>
          ) : null}
          {left.sec}
          <span class="ml-1 text-label text-text-muted">sec</span>
        </p>
        <div
          role="progressbar"
          aria-label="Time elapsed"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(done * 100)}
          class="mx-auto mt-4 h-1.5 max-w-[240px] overflow-hidden rounded-pill bg-edge"
        >
          <div class="h-full rounded-pill bg-light-fill" style={{ width: `${done * 100}%` }} />
        </div>
      </div>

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
        variant={ButtonVariant.Stop}
        icon={Square}
        disabled={busy}
        onClick={() => void stop()}
      >
        Stop this zone
      </Button>
    </div>
  );
}
