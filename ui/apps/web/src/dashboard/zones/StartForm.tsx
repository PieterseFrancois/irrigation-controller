// SPDX-License-Identifier: MIT
import type { ComponentChildren } from 'preact';
import { Play } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { ApiError, SourceState, type SourceId, type Zone } from '@irrigation/api';
import { Button, DurationPicker, SourceSlider, type SourceChoice } from '@irrigation/components';
import { controller } from '../../lib/controller';
import { store } from '../../store';
import { controllerFault, formatDuration } from '../model';
import {
  allowedSources,
  defaultStart,
  doneAtLabel,
  effectiveSource,
  willQueue,
} from '../startModel';

function sourceDetail(open: boolean): string {
  return open ? 'Open, in use' : 'Valve closed';
}

/**
 * A step title. With two steps (two water sources) each has its number in a circle, so the order is
 * clear. With one source there is only one step, so no number is shown.
 */
function StepHeading({
  id,
  step,
  children,
}: {
  id: string;
  step?: number;
  children: ComponentChildren;
}) {
  return (
    <h3 id={id} class="mb-3 flex items-center gap-3 text-subheading">
      {step === undefined ? null : (
        <span
          aria-hidden
          class="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-light-fill text-caption leading-none text-on-light tabular"
        >
          {step}
        </span>
      )}
      {children}
    </h3>
  );
}

/** How long, which water and the Start button. Starts the zone, or queues it when it must wait. */
export function StartForm({ zone, onClose }: { zone: Zone; onClose: () => void }) {
  const limits = store.limits.data.value;
  const settings = store.settings.data.value;
  const sources = store.activeSources.value;
  const states = store.sourceStatus.data.value ?? [];
  const bypass = store.bypass.data.value;
  const dualSource = settings?.dualSource ?? false;

  const [choice, setChoice] = useState(() =>
    defaultStart(
      zone,
      dualSource,
      limits ?? { maxRunSec: 3600, outputCount: 0, nameMaxLength: 24, maxValvesEnergised: 0 },
      store.lastStarts.data.value?.get(zone.id),
    ),
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (!limits || !settings) return <p class="py-6 text-center text-body">Loading</p>;

  const allowed = allowedSources(zone, dualSource);
  const armedFor: SourceId | undefined = bypass?.armed ? bypass.sourceId : undefined;
  // Cancelling the bypass, or letting it run out, takes a not allowed source away again.
  const sourceId = effectiveSource(choice.sourceId, allowed, armedFor);
  const bypassOn = armedFor === sourceId && !allowed.includes(sourceId);
  const locked = ([1, 2] as SourceId[]).filter((id) => !allowed.includes(id) && id !== armedFor);
  const source = sources.find((s) => s.id === sourceId);
  const queued = willQueue(
    sourceId,
    store.running.data.value ?? [],
    settings,
    store.override.data.value?.active ?? false,
    limits,
    store.sourcesById.value.size > 0 ? [...store.sourcesById.value.values()] : [],
  );
  const fault = controllerFault(store.alerts.data.value ?? []);
  const online = store.online.value;

  function report(error: unknown): void {
    setProblem(error instanceof ApiError ? error.message : 'Could not reach the controller.');
  }

  async function chooseSource(id: SourceId): Promise<void> {
    setProblem(null);
    setChoice((c) => ({ ...c, sourceId: id }));
    try {
      if (!allowed.includes(id)) await controller.armBypass(id, true);
      else if (bypass?.armed) await controller.cancelBypass();
    } catch (error) {
      report(error);
      setChoice((c) => ({ ...c, sourceId: allowed[0] ?? 1 }));
    }
  }

  async function start(): Promise<void> {
    if (!limits) return;
    setBusy(true);
    setProblem(null);
    try {
      await controller.startZone(zone.id, { durationSec: choice.durationSec, sourceId });
      onClose();
    } catch (error) {
      report(error);
      setBusy(false);
    }
  }

  const choices: [SourceChoice, SourceChoice] | undefined =
    sources.length === 2
      ? (sources.map((s) => ({
          id: s.id,
          name: s.name,
          colour: s.colour,
          icon: s.icon,
          detail: sourceDetail(states.find((x) => x.id === s.id)?.state === SourceState.Open),
        })) as [SourceChoice, SourceChoice])
      : undefined;

  const verb = queued ? 'Queue' : 'Start';
  const label = `${verb} ${formatDuration(choice.durationSec)}${
    dualSource && source ? ` on ${source.name}` : ''
  }`;

  return (
    <div class="flex flex-col gap-5">
      <section aria-labelledby="how-long">
        <StepHeading id="how-long" step={choices ? 1 : undefined}>
          How long?
        </StepHeading>
        <DurationPicker
          valueSec={choice.durationSec}
          onChange={(durationSec) => setChoice((c) => ({ ...c, durationSec }))}
          maxSec={limits.maxRunSec}
          doneAt={doneAtLabel(
            store.nowSec.value,
            choice.durationSec,
            store.controllerInfo.data.value?.timeZone.posix,
          )}
        />
      </section>

      {choices ? (
        <section aria-labelledby="which-water">
          <StepHeading id="which-water" step={2}>
            Which water?
          </StepHeading>
          <SourceSlider
            choices={choices}
            value={sourceId}
            onChange={(id) => void chooseSource(id)}
            locked={locked}
            bypassed={bypassOn}
            unlockedNote={bypassOn ? 'Bypass on, one start only' : undefined}
          />
        </section>
      ) : null}

      {!online ? (
        <p class="text-secondary text-warning">
          Offline. Starting works again when the controller is back.
        </p>
      ) : fault ? (
        <p
          role="alert"
          class="rounded-md border border-error bg-error-bg px-3 py-2 text-body text-error"
        >
          {fault.message} No zone can start until this is cleared.
        </p>
      ) : queued ? (
        <p class="text-secondary text-warning">
          Something is already running, so this will wait its turn.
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
        disabled={busy || fault !== undefined || !online}
        icon={Play}
        accent={bypassOn ? 'var(--color-warning)' : source?.colour}
        onClick={() => void start()}
      >
        {label}
      </Button>
    </div>
  );
}
