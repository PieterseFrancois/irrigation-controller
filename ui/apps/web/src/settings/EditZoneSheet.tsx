// SPDX-License-Identifier: MIT
import { Lock, X } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { checkName, type Zone } from '@irrigation/api';
import { Button, ButtonVariant, Dialog, Sheet, TextField } from '@irrigation/components';
import { controller } from '../lib/controller';
import { store } from '../store';
import { AllowedWaterPicker } from './AllowedWaterPicker';
import { describeError } from './model';
import { nameProblem, removeZoneText } from './zoneModel';

/** Edit a zone's name and water, or remove it. Its output is fixed by the wiring. */
export function EditZoneSheet({ zone, onClose }: { zone: Zone | null; onClose: () => void }) {
  return (
    <Sheet open={zone !== null} onClose={onClose} title="Edit zone">
      {zone ? <EditZoneForm key={zone.id} zone={zone} onDone={onClose} /> : null}
    </Sheet>
  );
}

function EditZoneForm({ zone, onDone }: { zone: Zone; onDone: () => void }) {
  const [name, setName] = useState(zone.name);
  const [water, setWater] = useState(zone.allowedWater);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();
  const [confirming, setConfirming] = useState(false);

  const maxLength = store.limits.data.value?.nameMaxLength ?? 24;
  const nameError = nameProblem(name, maxLength);
  const checked = checkName(name, maxLength);
  const changed = (checked.ok ? checked.name : name) !== zone.name || water !== zone.allowedWater;
  const online = store.online.value;

  async function run(action: () => Promise<void>): Promise<void> {
    setBusy(true);
    setProblem(undefined);
    try {
      await action();
      onDone();
    } catch (error) {
      setProblem(describeError(error));
      setBusy(false);
      setConfirming(false);
    }
  }

  const save = () =>
    run(async () => {
      if (!checked.ok) return;
      const updated = await controller.updateZone(
        zone.id,
        { name: checked.name, allowedWater: water },
        zone.rev,
      );
      store.zones.update((list) => list.map((z) => (z.id === zone.id ? updated : z)));
    });

  const remove = () =>
    run(async () => {
      await controller.deleteZone(zone.id, zone.rev);
      store.zones.update((list) => list.filter((z) => z.id !== zone.id));
      void store.outputs.refresh();
      void store.schedules.refresh();
    });

  return (
    <div class="flex flex-col gap-4">
      <div class="flex min-h-touch items-center gap-3 rounded-md border border-edge px-4 py-3">
        <span class="min-w-0 flex-1">
          <span class="block text-secondary text-text-muted">Output number</span>
          <span class="block text-secondary text-text-muted">Fixed by the wiring</span>
        </span>
        <span class="text-heading tabular">{zone.output}</span>
        <Lock size={16} aria-hidden class="shrink-0 text-text-muted" />
      </div>

      <TextField label="Name" value={name} onChange={setName} error={nameError} />
      <AllowedWaterPicker value={water} onChange={setWater} />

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
        disabled={busy || !online || nameError !== undefined || !changed}
        onClick={() => void save()}
      >
        Save
      </Button>
      <Button
        block
        variant={ButtonVariant.Remove}
        icon={X}
        disabled={busy || !online}
        onClick={() => setConfirming(true)}
      >
        Remove zone
      </Button>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Remove zone ${zone.output}, ${zone.name}?`}
        actions={
          <>
            <Button
              block
              variant={ButtonVariant.Remove}
              disabled={busy || !online}
              onClick={() => void remove()}
            >
              Remove zone
            </Button>
            <Button block variant={ButtonVariant.Ghost} onClick={() => setConfirming(false)}>
              Keep zone
            </Button>
          </>
        }
      >
        <p>{removeZoneText(zone, store.schedules.data.value ?? [], store.siteMap.data.value)}</p>
      </Dialog>
    </div>
  );
}
