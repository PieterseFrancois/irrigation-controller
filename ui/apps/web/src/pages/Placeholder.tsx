// SPDX-License-Identifier: MIT
import { PageHeader } from '../layout/PageHeader';

type Props = { title: string; note: string };

/** Temporary page body until the real screen is built. */
export function Placeholder({ title, note }: Props) {
  return (
    <>
      <PageHeader title={title} />
      <section class="rounded-lg border border-edge bg-glass p-4">
        <h2 class="text-subheading">Not built yet</h2>
        <p class="mt-2 text-secondary text-text-muted">{note}</p>
      </section>
    </>
  );
}
