// SPDX-License-Identifier: MIT
import { Square } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { ApiError } from '@irrigation/api';
import { Button, ButtonVariant, Dialog } from '@irrigation/components';
import { controller } from '../../lib/controller';
import { store } from '../../store';
import { stopAllSummary } from '../model';

/**
 * Asks once more before Stop all, so it cannot be hit by accident. The Stop all button comes first
 * and is large, so a deliberate second press is easy: it is the first thing focused, so Enter or
 * Space confirms too. Cancel is just as large.
 */
export function StopAllDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const running = store.running.data.value?.length ?? 0;
  const waiting = store.queue.data.value?.length ?? 0;

  async function stopAll(): Promise<void> {
    setBusy(true);
    setProblem(null);
    try {
      await controller.stopAll();
      onClose();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Could not reach the controller.');
    }
    setBusy(false);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Stop everything?"
      actions={
        <>
          <Button
            block
            variant={ButtonVariant.Stop}
            icon={Square}
            disabled={busy}
            onClick={() => void stopAll()}
          >
            Stop all
          </Button>
          <Button block variant={ButtonVariant.Ghost} onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <p>{stopAllSummary(running, waiting)}</p>
      {problem ? (
        <p
          role="alert"
          class="mt-3 rounded-md border border-error bg-error-bg px-3 py-2 text-body text-error"
        >
          {problem}
        </p>
      ) : null}
    </Dialog>
  );
}
