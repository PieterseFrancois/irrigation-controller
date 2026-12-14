// SPDX-License-Identifier: MIT
import { RunResult, type Run, type Source } from '@irrigation/api';
import { SourceIcon, StatusBadge } from '@irrigation/components';
import { runCaption, runFigure, runNote } from './historyModel';

/**
 * One run in a list: the zone's number, its name, when and who started it, the result, and how
 * long it ran. A run that went wrong has a line of words under it. The whole row opens the details.
 */
export function RunRow({
  run,
  posix,
  sources,
  dualSource,
  onOpen,
}: {
  run: Run;
  posix: string;
  sources: Map<number, Source>;
  /** With one source there is no choice to show, so the source mark is left out. */
  dualSource: boolean;
  onOpen: (run: Run) => void;
}) {
  const source = sources.get(run.sourceId);
  const note = runNote(run, sources);
  const showNote = note !== undefined && run.result !== RunResult.Completed;
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(run)}
        aria-label={`${run.zoneName}, ${runCaption(run, posix)}. Details`}
        class="flex min-h-touch w-full cursor-pointer flex-col gap-2 px-3 py-3 text-left hover:bg-glass focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text"
      >
        <span class="flex w-full items-center gap-3">
          <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-edge bg-glass text-label tabular">
            {run.zoneOutput}
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-subheading">{run.zoneName}</span>
            <span class="block truncate text-secondary text-text-muted">
              {runCaption(run, posix)}
            </span>
          </span>
          <span class="flex shrink-0 flex-col items-end gap-0.5">
            <StatusBadge result={run.result} />
            <span class="flex items-center gap-1 text-secondary text-text-muted tabular">
              {dualSource && source ? (
                <span style={{ color: source.colour }}>
                  <SourceIcon name={source.icon} size={14} />
                </span>
              ) : null}
              {runFigure(run)}
            </span>
          </span>
        </span>
        {showNote ? (
          <span class="block w-full rounded-md bg-inset px-3 py-2 text-secondary">{note}</span>
        ) : null}
      </button>
    </li>
  );
}
