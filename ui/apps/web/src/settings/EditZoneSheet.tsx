// SPDX-License-Identifier: MIT
import { Lock, X } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { checkName, type Zone } from '@irrigation/api';
import { Button, ButtonVariant, Dialog, NameField, Sheet } from '@irrigation/components';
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

/**
 * The fields of the edit form. In a sheet, saving closes it. In a panel beside the list it stays,
 * showing the zone as saved. Removing always leaves, through `onDone`.
 */
export function EditZoneForm({
  zone,
  onDone,
  closeOnSave = true,
}: {
  zone: Zone;
  onDone: () => void;
  closeOnSave?: boolean;
}) {
  const [name, setName] = useState(zone.name);
  const [water, setWater] = useState(zone.allowedWater);
  const [renaming, setRenaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();
  const [confirming, setConfirming] = useState(false);

  const maxLength = store.limits.data.value?.nameMaxLength ?? 24;
  const nameError = nameProblem(name, maxLength);
  const checked = checkName(name, maxLength);
  const changed = (checked.ok ? checked.name : name) !== zone.name || water !== zone.allowedWater;
  const online = store.online.value;

  async function run(action: () => Promise<void>, leave: boolean): Promise<void> {
    setBusy(true);
    setProblem(undefined);
    try {
      await action();
      if (leave) onDone();
      else setBusy(false);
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
    }, closeOnSave);

  const remove = () =>
    run(async () => {
      await controller.deleteZone(zone.id, zone.rev);
      store.zones.update((list) => list.filter((z) => z.id !== zone.id));
      void store.outputs.refresh();
      void store.schedules.refresh();
    }, true);

  return (
    <div class="flex flex-col gap-4">
      <div class="flex min-h-15 items-center gap-3 rounded-md border border-edge px-4 py-3">
        <span class="min-w-0 flex-1">
          <span class="block text-secondary text-text-muted">Output number</span>
          <span class="block text-secondary text-text-muted">Fixed by the wiring</span>
        </span>
        <span class="text-heading tabular">{zone.output}</span>
        <Lock size={16} aria-hidden class="shrink-0 text-text-muted" />
      </div>

      <NameField
        label="Name"
        value={name}
        onChange={setName}
        validate={(text) => nameProblem(text, maxLength)}
        onEditingChange={setRenaming}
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

      <div class="flex flex-col gap-3 md:flex-row">
        <div class="md:flex-1">
          <Button
            block
            disabled={busy || !online || renaming || nameError !== undefined || !changed}
            onClick={() => void save()}
          >
            Save
          </Button>
        </div>
        <div class="md:flex-1">
          <Button
            block
            variant={ButtonVariant.Remove}
            icon={X}
            disabled={busy || !online}
            onClick={() => setConfirming(true)}
          >
            Remove zone
          </Button>
        </div>
      </div>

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
