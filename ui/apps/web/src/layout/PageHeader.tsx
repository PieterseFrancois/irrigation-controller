// SPDX-License-Identifier: MIT
import type { ComponentChildren } from 'preact';

type Props = { title: string; action?: ComponentChildren };

/** Page title with an optional action on the right, for example Stop all on the dashboard. */
export function PageHeader({ title, action }: Props) {
  return (
    <header class="flex min-h-touch items-center justify-between gap-3 pb-3">
      <h1 class="text-title leading-11">{title}</h1>
      {action}
    </header>
  );
}
