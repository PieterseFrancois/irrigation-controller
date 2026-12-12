// SPDX-License-Identifier: MIT
import { ChevronLeft } from 'lucide-preact';
import type { ComponentChildren } from 'preact';

type Props = {
  title: string;
  action?: ComponentChildren;
  /** Where the round back button goes. Leave it out on a top level page. */
  back?: string;
};

/**
 * Page title with an optional action on the right, for example Stop all on the dashboard.
 * A page below another has a round back button on the left.
 */
export function PageHeader({ title, action, back }: Props) {
  return (
    <header class="flex min-h-touch items-center justify-between gap-3 pb-3">
      <div class="flex min-w-0 items-center gap-3">
        {back !== undefined ? (
          <a
            href={back}
            aria-label="Back"
            class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            <ChevronLeft size={20} aria-hidden />
          </a>
        ) : null}
        <h1 class="truncate text-title leading-11">{title}</h1>
      </div>
      {action}
    </header>
  );
}
