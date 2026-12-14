// SPDX-License-Identifier: MIT
import { ChevronRight } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { AllowedWater, checkName, type Zone } from '@irrigation/api';
import { Button, NameField, Sheet } from '@irrigation/components';
import { controller } from '../lib/controller';
import { store } from '../store';
import { AllowedWaterPicker } from './AllowedWaterPicker';
import { ChooseOutputSheet } from './ChooseOutputSheet';
import { describeError } from './model';
import { nameProblem } from './zoneModel';

/** Add a zone: which output it is wired to, what to call it, and which water it may use. */
export function AddZoneSheet({
  open,
  onClose,
}: {
  open: boolean;
  /** Called when the sheet closes. It gets the zone if one was added. */
  onClose: (added?: Zone) => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Add a zone">
      {open ? <AddZoneForm onDone={onClose} /> : null}
    </Sheet>
  );
}

/** The fields of the add form. It is shown in a sheet on a phone and in a panel on a tablet. */
export function AddZoneForm({ onDone }: { onDone: (added?: Zone) => void }) {
  const [output, setOutput] = useState<number | undefined>();
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState(true);
  const [water, setWater] = useState(AllowedWater.Either);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();

  const outputs = store.outputs.data.value ?? [];
  const free = outputs.filter((o) => o.use === 'Free').length;
  const maxLength = store.limits.data.value?.nameMaxLength ?? 24;
  const ready =
    output !== undefined &&
    !renaming &&
    nameProblem(name, maxLength) === undefined &&
    store.online.value;

  async function add(): Promise<void> {
    const checked = checkName(name, maxLength);
    if (output === undefined || !checked.ok) return;
    setBusy(true);
    setProblem(undefined);
    try {
      const zone = await controller.createZone({
        output,
        name: checked.name,
        allowedWater: water,
      });
      // The controller's own announcement may already have put the zone in the list.
      store.zones.update((list) => (list.some((z) => z.id === zone.id) ? list : [...list, zone]));
      void store.outputs.refresh();
      onDone(zone);
    } catch (error) {
      setProblem(describeError(error));
      void store.outputs.refresh(); // someone may have taken that output
      setBusy(false);
    }
  }

  return (
    <div class="flex flex-col gap-4">
      <button
        type="button"
        onClick={() => setChoosing(true)}
        class="flex min-h-15 w-full cursor-pointer items-center gap-3 rounded-md border border-edge px-4 py-3 text-left hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
      >
        <span class="min-w-0 flex-1">
          <span class="block text-secondary text-text-muted">Output number</span>
          <span class="block text-secondary text-text-muted">
            Match the solenoid wiring, {free} free
          </span>
        </span>
        <span class="text-subheading tabular">{output ?? 'Choose'}</span>
        <ChevronRight size={18} aria-hidden class="shrink-0 text-text-muted" />
      </button>
      <ChooseOutputSheet
        open={choosing}
        onClose={() => setChoosing(false)}
        outputs={outputs}
        current={output}
        onChoose={setOutput}
      />

      <NameField
        label="Name"
        value={name}
        onChange={setName}
        validate={(text) => nameProblem(text, maxLength)}
        onEditingChange={setRenaming}
        placeholder="For example Vegetable patch"
      />
      <AllowedWaterPicker value={water} onChange={setWater} />

      {problem ? (
        <p
          role="alert"
          class="rounded-md border border-error bg-error-bg px-3 py-2 text-body text-error"
        >
          {problem}
        </p>
      ) : null}
      <Button block disabled={!ready || busy} onClick={() => void add()}>
        Add zone
      </Button>
    </div>
  );
}
