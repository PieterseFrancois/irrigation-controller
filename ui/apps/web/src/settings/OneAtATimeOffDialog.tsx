// SPDX-License-Identifier: MIT
import { HoldConfirmDialog } from './HoldConfirmDialog';

/**
 * Turning off "one source at a time" lets both sources run together for good, so it takes a held
 * button (5 seconds, longer than the 3 second override hold), not a tap.
 */
export function OneAtATimeOffDialog({
  open,
  onClose,
  onConfirm,
  first,
  second,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  first: string;
  second: string;
}) {
  return (
    <HoldConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={onConfirm}
      title="Let both sources run together?"
      keepLabel="Keep one at a time"
      holdLabel="Hold to allow both together"
      alternativeLabel="Allow both together"
    >
      Only do this if your plumbing can supply {first} and {second} at the same time. Schedules and
      manual starts will no longer wait for the other source. You can switch it back on at any time.
    </HoldConfirmDialog>
  );
}
