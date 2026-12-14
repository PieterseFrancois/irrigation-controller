// SPDX-License-Identifier: MIT
import { RunResult, type Source, type SourceId, type Zone } from '@irrigation/api';
import { Button, ButtonVariant, ChoiceList, Sheet, resultLabel } from '@irrigation/components';
import { useState } from 'preact/hooks';

export type RunFilter = {
  zoneId?: number;
  result?: RunResult;
  sourceId?: SourceId;
};

export const NO_FILTER: RunFilter = {};

/** How many things are being filtered, for the Filter button's badge. */
export const filterCount = (f: RunFilter): number =>
  (f.zoneId !== undefined ? 1 : 0) +
  (f.result !== undefined ? 1 : 0) +
  (f.sourceId !== undefined ? 1 : 0);

/** The filter with one choice cleared, and another put in its place if there is one. */
function without(f: RunFilter, key: keyof RunFilter, put: RunFilter | undefined): RunFilter {
  const next = { ...f, ...put };
  if (!put) delete next[key];
  return next;
}

const RESULTS = [
  RunResult.Completed,
  RunResult.Stopped,
  RunResult.StopAll,
  RunResult.Rejected,
  RunResult.Interrupted,
  RunResult.Skipped,
  RunResult.NoFlow,
];

/** Narrow the runs by zone, by result and, with two sources, by source. */
export function RunFilterSheet({
  open,
  onClose,
  value,
  onApply,
  zones,
  sources,
}: {
  open: boolean;
  onClose: () => void;
  value: RunFilter;
  onApply: (filter: RunFilter) => void;
  zones: Zone[];
  /** Left empty with one source, because there is nothing to choose. */
  sources: Source[];
}) {
  const [draft, setDraft] = useState<RunFilter>(value);
  // Each time it opens, start from what is applied now.
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setDraft(value);
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filter runs"
      footer={
        <div class="flex flex-col gap-2">
          <Button
            block
            onClick={() => {
              onApply(draft);
              onClose();
            }}
          >
            Show runs
          </Button>
          <Button
            block
            variant={ButtonVariant.Ghost}
            disabled={filterCount(draft) === 0}
            onClick={() => setDraft(NO_FILTER)}
          >
            Clear filters
          </Button>
        </div>
      }
    >
      <h3 class="mb-1 text-overline text-text-muted uppercase">Result</h3>
      <ChoiceList
        label="Result"
        value={draft.result ?? 'All'}
        onChange={(v) => {
          setDraft(without(draft, 'result', v === 'All' ? undefined : { result: v as RunResult }));
        }}
        options={[
          { value: 'All', label: 'All results' },
          ...RESULTS.map((r) => ({ value: r, label: resultLabel(r) })),
        ]}
      />
      {sources.length > 1 ? (
        <>
          <h3 class="mt-4 mb-1 text-overline text-text-muted uppercase">Water source</h3>
          <ChoiceList
            label="Water source"
            value={draft.sourceId ?? 0}
            onChange={(v) => {
              setDraft(
                without(draft, 'sourceId', v === 0 ? undefined : { sourceId: v as SourceId }),
              );
            }}
            options={[
              { value: 0, label: 'Any source' },
              ...sources.map((s) => ({ value: s.id as number, label: s.name })),
            ]}
          />
        </>
      ) : null}
      <h3 class="mt-4 mb-1 text-overline text-text-muted uppercase">Zone</h3>
      <ChoiceList
        label="Zone"
        value={draft.zoneId ?? 0}
        onChange={(v) => {
          setDraft(without(draft, 'zoneId', v === 0 ? undefined : { zoneId: v }));
        }}
        options={[
          { value: 0, label: 'All zones' },
          ...zones.map((z) => ({ value: z.id, label: `${z.output}  ${z.name}` })),
        ]}
      />
    </Sheet>
  );
}
