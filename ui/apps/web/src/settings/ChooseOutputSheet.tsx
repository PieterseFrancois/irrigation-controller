// SPDX-License-Identifier: MIT
import { useState } from 'preact/hooks';
import { Button, Sheet, WheelPicker } from '@irrigation/components';
import { freeOutputs, skippedOutputExample } from './model';
import type { OutputInfo } from '@irrigation/api';

/**
 * Choose which output the new zone is wired to. Only free outputs are listed, so a number that is
 * taken, or that belongs to a water source, cannot be picked.
 */
export function ChooseOutputSheet({
  open,
  onClose,
  outputs,
  current,
  onChoose,
}: {
  open: boolean;
  onClose: () => void;
  outputs: OutputInfo[];
  /** The output chosen before, if any. */
  current: number | undefined;
  onChoose: (output: number) => void;
}) {
  const free = freeOutputs(outputs);
  const skipped = skippedOutputExample(outputs);
  return (
    <Sheet open={open} onClose={onClose} title="Choose an output">
      {open ? (
        <Wheel
          free={free}
          current={current}
          skipped={skipped}
          onChoose={(n) => {
            onChoose(n);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}

function Wheel({
  free,
  current,
  skipped,
  onChoose,
}: {
  free: number[];
  current: number | undefined;
  skipped: number | undefined;
  onChoose: (output: number) => void;
}) {
  const [value, setValue] = useState(
    current !== undefined && free.includes(current) ? current : (free[0] ?? 0),
  );
  if (free.length === 0) {
    return <p class="py-6 text-center text-body text-text-muted">Every output is in use.</p>;
  }
  return (
    <>
      <WheelPicker
        label="Output number"
        value={value}
        onChange={setValue}
        options={free.map((n) => ({ value: n, label: String(n) }))}
      />
      <p class="mt-3 text-center text-secondary text-text-muted">
        Only free outputs are listed
        {skipped !== undefined ? `, including any that were skipped, such as ${skipped}` : ''}.
      </p>
      <div class="mt-4">
        <Button block onClick={() => onChoose(value)}>
          Use output {value}
        </Button>
      </div>
    </>
  );
}
