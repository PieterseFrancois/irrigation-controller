// SPDX-License-Identifier: MIT
import { ChevronLeft } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { Leaves } from './Leaves';
import { SetupScreen, stepNumber } from './setupModel';
import { StepRail, StepStrip } from './StepRail';

/** "Step 2 of 4" and four bars, filled up to it. The review says "Last step" with all four full. */
function StepBar({ screen }: { screen: SetupScreen }) {
  const step = stepNumber(screen);
  const last = screen === SetupScreen.Review;
  if (!step && !last) return null;
  return (
    <div class="mb-4 md:hidden">
      <p class="mb-2 text-label text-text-muted">{last ? 'Last step' : `Step ${step} of 4`}</p>
      <div class="flex gap-2" aria-hidden>
        {[1, 2, 3, 4].map((n) => (
          <span
            key={n}
            class={`h-1 flex-1 rounded-full ${last || n <= (step ?? 0) ? 'bg-text' : 'bg-edge'}`}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * The frame every setup screen sits in. A phone gets the page itself, with the actions fixed at the
 * bottom. A tablet held upright gets the steps across the top and a card. A wide screen gets the
 * steps down the left and a card beside them.
 */
export function SetupLayout({
  screen,
  title,
  onBack,
  banner,
  dimmed = false,
  actions,
  children,
}: {
  screen: SetupScreen;
  /** The page's heading. Screens that bring their own heading leave it out. */
  title?: string;
  onBack?: () => void;
  /** A message across the top, for example that the controller was lost. */
  banner?: ComponentChildren;
  /** What is on the page is out of date, so it is faded and cannot be used. */
  dimmed?: boolean;
  actions?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <div class="relative min-h-dvh overflow-hidden bg-page text-text">
      <Leaves />
      {banner ? <div class="relative z-10">{banner}</div> : null}
      <div class="relative mx-auto flex min-h-dvh w-full max-w-[1100px] flex-col px-4 py-6 md:items-center md:justify-center md:gap-6 md:px-6 md:py-10">
        <StepStrip screen={screen} />
        <div class="flex w-full flex-1 flex-col md:landscape:max-w-[900px] md:landscape:flex-none md:landscape:flex-row md:landscape:items-stretch md:landscape:gap-5 md:flex-none md:items-center">
          <StepRail screen={screen} />
          <section
            aria-label={title}
            inert={dimmed ? true : undefined}
            class={`flex w-full flex-1 flex-col md:flex-none md:landscape:min-w-0 md:landscape:flex-1 md:max-w-[560px] md:landscape:max-w-none md:rounded-sheet md:border md:border-edge md:bg-glass md:p-6 md:shadow-dialog ${
              dimmed ? 'opacity-60' : ''
            }`}
          >
            {title ? (
              <header class="mb-4 flex items-center gap-3 md:landscape:mb-5">
                {onBack ? (
                  <button
                    type="button"
                    aria-label="Back"
                    onClick={onBack}
                    class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text md:size-10"
                  >
                    <ChevronLeft size={20} aria-hidden />
                  </button>
                ) : null}
                <h1 class="min-w-0 text-title">{title}</h1>
              </header>
            ) : null}
            <StepBar screen={screen} />
            <div class="flex flex-1 flex-col gap-4">{children}</div>
            {actions ? <div class="mt-6 flex flex-col gap-3 md:mt-6">{actions}</div> : null}
          </section>
        </div>
      </div>
    </div>
  );
}
