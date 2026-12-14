// SPDX-License-Identifier: MIT
import { useState } from 'preact/hooks';
import { NameInvalidReason, checkName } from '@irrigation/api';
import { Button, Notice, NoticeTone, Sheet } from '@irrigation/components';
import { controller } from '../lib/controller';
import { SetupField } from '../setup/SetupField';
import { store } from '../store';
import { describeError } from './model';

const REASONS: Record<NameInvalidReason, string> = {
  [NameInvalidReason.Empty]: 'Type a name, or clear it to remove the name.',
  [NameInvalidReason.TooLong]: 'That name is too long.',
  [NameInvalidReason.InvalidCharacter]:
    'That name has a character that is not allowed. Use letters, numbers, spaces and a few marks.',
};

/** Name the controller, or take its name off, so several can be told apart. */
export function ControllerNameSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Controller name">
      {open ? <NameForm onDone={onClose} /> : null}
    </Sheet>
  );
}

function NameForm({ onDone }: { onDone: () => void }) {
  const current = store.controllerInfo.data.value?.name ?? '';
  const maxLength = store.limits.data.value?.nameMaxLength ?? 24;
  const [name, setName] = useState(current);
  const [problem, setProblem] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const typed = name.trim().length > 0;
  const checked = typed ? checkName(name, maxLength) : undefined;
  const invalid = checked && !checked.ok ? REASONS[checked.reason] : undefined;
  const unchanged = (checked?.ok ? checked.name : '') === current;

  async function save(): Promise<void> {
    setBusy(true);
    try {
      store.controllerInfo.set(await controller.setControllerName(name));
      onDone();
    } catch (error) {
      setProblem(describeError(error));
      setBusy(false);
    }
  }

  return (
    <div class="flex flex-col gap-4">
      <p class="text-body text-text-muted">Helps you tell controllers apart.</p>
      <SetupField
        label="Name"
        value={name}
        onChange={setName}
        problem={invalid}
        hint={`1 to ${maxLength} characters. Letters, numbers, spaces and a few marks.`}
        autoFocus
      />
      {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
      <Button
        block
        disabled={busy || !store.online.value || invalid !== undefined || unchanged}
        onClick={() => void save()}
      >
        Save
      </Button>
    </div>
  );
}
