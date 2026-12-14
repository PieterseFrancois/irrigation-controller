// SPDX-License-Identifier: MIT
import { Check, Info, SkipForward, Square, TriangleAlert } from 'lucide-preact';
import { RunResult } from '@irrigation/api';
import type { IconComponent } from '../buttons/Button';

type Look = { label: string; Icon: IconComponent; colour: string };

/** State is never shown by colour alone: every result has an icon and a word. */
const looks: Record<RunResult, Look> = {
  [RunResult.Completed]: { label: 'Completed', Icon: Check, colour: 'text-recycled' },
  [RunResult.Stopped]: { label: 'Stopped', Icon: Square, colour: 'text-text-muted' },
  [RunResult.StopAll]: { label: 'Stop all', Icon: Square, colour: 'text-error' },
  [RunResult.Rejected]: { label: 'Rejected', Icon: Info, colour: 'text-warning' },
  [RunResult.Interrupted]: { label: 'Interrupted', Icon: TriangleAlert, colour: 'text-warning' },
  [RunResult.NoFlow]: { label: 'No flow', Icon: TriangleAlert, colour: 'text-warning' },
  [RunResult.Skipped]: { label: 'Skipped', Icon: SkipForward, colour: 'text-text-muted' },
  // Reserved for the flow meter slice. Placeholder looks until the badges are designed (spec Q16).
  [RunResult.HighFlow]: { label: 'High flow', Icon: TriangleAlert, colour: 'text-warning' },
  [RunResult.NoPressure]: { label: 'No pressure', Icon: TriangleAlert, colour: 'text-warning' },
};

/** The word for a result, for example "Stop all". */
export const resultLabel = (result: RunResult): string => looks[result].label;

export function StatusBadge({ result }: { result: RunResult }) {
  const { label, Icon, colour } = looks[result];
  return (
    <span class={`inline-flex items-center gap-1 text-caption ${colour}`}>
      <Icon size={14} aria-hidden />
      {label}
    </span>
  );
}
