// SPDX-License-Identifier: MIT
import { Play, X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ApiError, SourceState, type SourceId, type Zone } from '@irrigation/api';
import {
  Button,
  DurationPicker,
  Sheet,
  SourceSlider,
  type SourceChoice,
} from '@irrigation/components';
import { controller } from '../lib/controller';
import { store } from '../store';
import { allowedWaterLabel, formatDuration } from './model';
import { allowedSources, defaultStart, doneAtLabel, willQueue } from './startModel';

function sourceDetail(open: boolean): string {
  return open ? 'Open, in use' : 'Valve closed';
}

/** The number tile that names a zone in the start sheet and the start panel. */
function ZoneTile({ output }: { output: number }) {
  return (
    <span class="inline-flex size-13 shrink-0 items-center justify-center rounded-md bg-light-fill text-subheading text-on-light tabular">
      {output}
    </span>
  );
}

/** What water a zone may use, as the line under its name. */
function useAllowedWater(zone: Zone | null): string | undefined {
  const dualSource = store.settings.data.value?.dualSource ?? false;
  return zone ? allowedWaterLabel(zone, store.sourcesById.value, dualSource) : undefined;
}

function StartForm({ zone, onClose }: { zone: Zone; onClose: () => void }) {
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
      limits ?? { maxRunSec: 3600, outputCount: 0, nameMaxLength: 24 },
      store.lastStarts.data.value?.get(zone.id),
    ),
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (!limits || !settings) return <p class="py-6 text-center text-body">Loading</p>;

  const allowed = allowedSources(zone, dualSource);
  const armedFor: SourceId | undefined = bypass?.armed ? bypass.sourceId : undefined;
  const bypassOn = armedFor === choice.sourceId && !allowed.includes(choice.sourceId);
  const locked = ([1, 2] as SourceId[]).filter((id) => !allowed.includes(id) && id !== armedFor);
  const source = sources.find((s) => s.id === choice.sourceId);
  const queued = willQueue(
    choice.sourceId,
    store.running.data.value ?? [],
    settings,
    store.override.data.value?.active ?? false,
  );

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
      await controller.startZone(zone.id, choice);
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
        <h3 id="how-long" class="mb-3 text-subheading">
          How long?
        </h3>
        <DurationPicker
          valueSec={choice.durationSec}
          onChange={(durationSec) => setChoice((c) => ({ ...c, durationSec }))}
          maxSec={limits.maxRunSec}
          doneAt={doneAtLabel(store.nowSec.value, choice.durationSec)}
        />
      </section>

      {choices ? (
        <section aria-labelledby="which-water">
          <h3 id="which-water" class="mb-3 text-subheading">
            Which water?
          </h3>
          <SourceSlider
            choices={choices}
            value={choice.sourceId}
            onChange={(id) => void chooseSource(id)}
            locked={locked}
            bypassed={bypassOn}
            unlockedNote={bypassOn ? 'Bypass on, one start only' : undefined}
          />
        </section>
      ) : null}

      {queued ? (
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
        disabled={busy}
        icon={Play}
        accent={bypassOn ? 'var(--color-warning)' : source?.colour}
        onClick={() => void start()}
      >
        {label}
      </Button>
    </div>
  );
}

/** On a phone: opens from the bottom when a zone is tapped. It starts that zone, or queues it. */
export function StartSheet({ zone, onClose }: { zone: Zone | null; onClose: () => void }) {
  const subtitle = useAllowedWater(zone);
  return (
    <Sheet
      open={zone !== null}
      onClose={onClose}
      title={zone?.name ?? ''}
      subtitle={subtitle}
      lead={zone ? <ZoneTile output={zone.output} /> : undefined}
    >
      {zone ? <StartForm key={zone.id} zone={zone} onClose={onClose} /> : null}
    </Sheet>
  );
}

/**
 * From tablet width up: the same start form in the right hand panel, in place of the status panel.
 * In portrait it sits below the list instead, and scrolls into view when it opens. Tapping another
 * zone switches it to that zone. Closing it, or starting, brings the status back.
 */
export function StartPanel({ zone, onClose }: { zone: Zone; onClose: () => void }) {
  const subtitle = useAllowedWater(zone);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [zone.id]);
  return (
    <aside
      ref={panel}
      aria-label={`Start ${zone.name}`}
      class="rounded-lg border border-edge bg-green-shadow p-4"
    >
      <div class="mb-4 flex items-center gap-3">
        <ZoneTile output={zone.output} />
        <div class="min-w-0 flex-1">
          <h2 class="truncate text-heading">{zone.name}</h2>
          {subtitle ? <p class="truncate text-secondary text-text-muted">{subtitle}</p> : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          <X size={18} aria-hidden />
        </button>
      </div>
      <StartForm key={zone.id} zone={zone} onClose={onClose} />
    </aside>
  );
}
