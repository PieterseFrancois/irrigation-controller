// SPDX-License-Identifier: MIT
import { Check, Droplet } from 'lucide-preact';
import { SETUP_STEPS, SetupScreen, StepState, stepState } from './setupModel';

const FOOTNOTE = 'About 3 minutes. Nothing is saved to the controller until the last step.';

/** The tile with a drop in it, and the words "Controller setup". */
export function SetupBrand() {
  return (
    <div class="flex items-center gap-3">
      <span class="flex size-11 items-center justify-center rounded-md border border-edge bg-glass">
        <Droplet size={22} aria-hidden />
      </span>
      <span class="text-heading">Controller setup</span>
    </div>
  );
}

function Mark({ state, n }: { state: StepState; n: number }) {
  if (state === StepState.Done) {
    return (
      <span class="flex size-9 shrink-0 items-center justify-center rounded-full border border-edge bg-glass">
        <Check size={16} aria-hidden />
      </span>
    );
  }
  return (
    <span
      class={`flex size-9 shrink-0 items-center justify-center rounded-full text-label tabular ${
        state === StepState.Current
          ? 'bg-light-fill text-on-light'
          : 'border border-edge bg-green-shadow text-text-muted'
      }`}
    >
      {n}
    </span>
  );
}

const stateWord = (s: StepState) =>
  s === StepState.Done ? ', done' : s === StepState.Current ? ', now' : '';

/** The steps down the left of a wide screen, with the ones done ticked. */
export function StepRail({ screen }: { screen: SetupScreen }) {
  return (
    <aside
      aria-label="Setup steps"
      class="hidden w-[280px] shrink-0 flex-col rounded-sheet border border-edge bg-glass p-5 md:landscape:flex"
    >
      <SetupBrand />
      <ol class="mt-8 flex flex-col">
        {SETUP_STEPS.map((step, i) => {
          const state = stepState(screen, i + 1);
          return (
            <li key={step.title} class="relative flex gap-3 pb-8 last:pb-0">
              {i < SETUP_STEPS.length - 1 ? (
                <span
                  aria-hidden
                  class={`absolute top-9 bottom-0 left-[17px] w-px ${state === StepState.Done ? 'bg-text' : 'bg-edge'}`}
                />
              ) : null}
              <Mark state={state} n={i + 1} />
              <span class="min-w-0">
                <span
                  class={`block text-subheading ${state === StepState.Upcoming ? 'text-text-muted' : ''}`}
                >
                  {step.title}
                  <span class="sr-only">{stateWord(state)}</span>
                </span>
                <span class="block text-secondary text-text-muted">{step.blurb}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p class="mt-auto border-t border-edge pt-4 text-secondary text-text-muted">{FOOTNOTE}</p>
    </aside>
  );
}

/** The steps across the top of a tablet held upright. */
export function StepStrip({ screen }: { screen: SetupScreen }) {
  return (
    <div class="hidden w-full max-w-[560px] flex-col items-center gap-5 md:portrait:flex">
      <SetupBrand />
      <ol class="flex w-full items-start justify-between">
        {SETUP_STEPS.map((step, i) => {
          const state = stepState(screen, i + 1);
          const label = 'short' in step ? step.short : step.title;
          return (
            <li key={step.title} class="flex flex-1 items-start last:flex-none">
              <span class="flex w-20 flex-col items-center gap-1 text-center">
                <Mark state={state} n={i + 1} />
                <span
                  class={`text-label whitespace-nowrap ${state === StepState.Upcoming ? 'text-text-muted' : ''}`}
                >
                  {label}
                  <span class="sr-only">{stateWord(state)}</span>
                </span>
              </span>
              {i < SETUP_STEPS.length - 1 ? (
                <span aria-hidden class="mx-1 mt-[18px] h-px flex-1 bg-edge" />
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
