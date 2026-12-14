// SPDX-License-Identifier: MIT
import { Check, ChevronRight } from 'lucide-preact';
import { Button } from '@irrigation/components';
import { settingsPath } from '../../lib/settingsRoute';
import { SetupStatus, optionalLeftLabel, setupSteps, type SetupStep } from './setupModel';

/** Each step goes to the Settings page where it is done. */
function goTo(id: SetupStep['id']): void {
  window.location.hash = {
    Connected: settingsPath.controller,
    Zones: settingsPath.zones,
    Sources: settingsPath.source(1),
    Map: settingsPath.map,
  }[id];
}

function StepMark({ step, number }: { step: SetupStep; number: number }) {
  return step.status === SetupStatus.Done ? (
    <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-light-fill text-on-light">
      <Check size={18} aria-hidden />
    </span>
  ) : (
    <span
      aria-hidden
      class="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-text-muted text-label tabular"
    >
      {number}
    </span>
  );
}

/**
 * The first run: nothing can water until a zone exists, so the Dashboard shows a short checklist
 * instead of an empty list. The step to do now has the main button.
 */
export function SetupChecklist() {
  const steps = setupSteps(0, window.location.host);
  return (
    <section class="rounded-lg border border-edge bg-glass p-4" aria-labelledby="setup-heading">
      <h2 id="setup-heading" class="text-heading">
        Set up your garden
      </h2>
      <p class="mb-3 text-secondary text-text-muted">Two minutes. You can come back to this.</p>
      <ol class="rounded-md bg-inset px-4">
        {steps.map((step, index) => (
          <li key={step.id} class="border-t border-edge py-3 first:border-t-0">
            <div class="flex items-center gap-3">
              <StepMark step={step} number={index + 1} />
              <div class="min-w-0 flex-1">
                <p class="text-subheading">{step.title}</p>
                <p class="text-secondary text-text-muted">{step.caption}</p>
              </div>
              <span class="shrink-0 text-caption text-text-muted">{step.status}</span>
            </div>
            {step.status === SetupStatus.Next ? (
              <div class="mt-3">
                <Button block onClick={() => goTo(step.id)}>
                  Add zones
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Once zones exist, the checklist shrinks to the steps still open, at the top of the zone list.
 * Hide puts it away for good on this device.
 */
export function SetupCompact({ onHide }: { onHide: () => void }) {
  const steps = setupSteps(1, window.location.host);
  const open = steps.filter((s) => s.status === SetupStatus.Optional);
  return (
    <section aria-label="Setup" class="mb-3 rounded-md border border-edge bg-glass px-3">
      <div class="flex min-h-touch items-center gap-3">
        <span class="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-light-fill text-on-light">
          <Check size={16} aria-hidden />
        </span>
        <p class="flex-1 text-label">{optionalLeftLabel(steps)}</p>
        <button
          type="button"
          onClick={onHide}
          class="min-h-touch min-w-touch cursor-pointer text-caption text-text-muted hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          Hide
        </button>
      </div>
      <ul>
        {open.map((step) => (
          <li key={step.id} class="border-t border-edge">
            <button
              type="button"
              onClick={() => goTo(step.id)}
              class="flex min-h-14 w-full cursor-pointer items-center gap-3 text-left hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            >
              <span
                aria-hidden
                class="size-7 shrink-0 rounded-full border border-dashed border-text-muted"
              />
              <span class="min-w-0 flex-1">
                <span class="block text-subheading">{step.title}</span>
                <span class="block text-secondary text-text-muted">
                  {step.compactCaption ?? step.caption}
                </span>
              </span>
              <ChevronRight size={18} aria-hidden class="shrink-0 text-text-muted" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
