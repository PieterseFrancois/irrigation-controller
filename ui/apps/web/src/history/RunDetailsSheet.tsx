// SPDX-License-Identifier: MIT
import { RunResult, type Run, type Source } from '@irrigation/api';
import {
  Button,
  ButtonVariant,
  Notice,
  NoticeTone,
  Sheet,
  SourceIcon,
  StatusBadge,
} from '@irrigation/components';
import type { ComponentChildren } from 'preact';
import { features } from '../lib/features';
import { historyPath } from '../lib/historyRoute';
import { clockTime } from '../dashboard/startModel';
import { dayMonth, localDay } from '../schedules/scheduleModel';
import { formatLitres, runFigure, runNote, startedBy } from './historyModel';

function Line({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <div class="flex min-h-touch items-center justify-between gap-4 border-b border-edge py-2 last:border-b-0">
      <dt class="text-body text-text-muted">{label}</dt>
      <dd class="text-right text-subheading">{children}</dd>
    </div>
  );
}

/** "Sat 5 Dec, 14:03", on the controller's clock. */
function startedLabel(run: Run, posix: string): string {
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][
    localDay(run.startedAt, posix).weekday
  ];
  return `${weekday} ${dayMonth(localDay(run.startedAt, posix).iso)}, ${clockTime(run.startedAt, posix)}`;
}

/** Everything about one run. A run that went wrong says so first, in words. */
export function RunDetailsSheet({
  run,
  onClose,
  posix,
  sources,
  zoneNames,
  dualSource,
  showZoneLink = true,
}: {
  run: Run | undefined;
  onClose: () => void;
  posix: string;
  sources: Map<number, Source>;
  /** Zone names by id, for "ran with". */
  zoneNames: Map<number, string>;
  dualSource: boolean;
  /** The zone's own page has no link to itself. */
  showZoneLink?: boolean;
}) {
  const open = run !== undefined;
  if (!run) return <Sheet open={false} onClose={onClose} title="Run details" children={null} />;
  const source = sources.get(run.sourceId);
  const note = runNote(run, sources);
  const wrong = run.result !== RunResult.Completed && run.result !== RunResult.Stopped;
  const litres =
    run.litres === undefined || !features.flowMeter
      ? undefined
      : run.litresEstimated || (run.ranWith && run.ranWith.length > 0)
        ? `about ${formatLitres(run.litres)}, estimate`
        : `${formatLitres(run.litres)} measured`;
  const ranWith = (run.ranWith ?? []).map((id) => zoneNames.get(id) ?? `Zone ${id}`);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Run details"
      lead={
        <span class="inline-flex size-11 items-center justify-center rounded-md border border-edge bg-glass text-subheading tabular">
          {run.zoneOutput}
        </span>
      }
      footer={
        showZoneLink ? (
          <Button
            block
            variant={ButtonVariant.Ghost}
            onClick={() => {
              onClose();
              window.location.hash = historyPath.zone(run.zoneId);
            }}
          >
            See {run.zoneName} history
          </Button>
        ) : undefined
      }
    >
      <div class="mb-3">
        <p class="text-subheading">{run.zoneName}</p>
        <StatusBadge result={run.result} />
      </div>
      {wrong && note ? (
        <div class="mb-3">
          <Notice tone={NoticeTone.Warning}>{note}</Notice>
        </div>
      ) : null}
      <dl>
        <Line label="Started">{startedLabel(run, posix)}</Line>
        <Line label="Ran for">{runFigure(run)}</Line>
        {litres ? <Line label="Water used">{litres}</Line> : null}
        {ranWith.length > 0 ? <Line label="Ran with">{ranWith.join(', ')}</Line> : null}
        <Line label="Started by">{startedBy(run)}</Line>
        {dualSource && source ? (
          <Line label="Water source">
            <span class="inline-flex items-center gap-1">
              <span style={{ color: source.colour }}>
                <SourceIcon name={source.icon} size={16} />
              </span>
              {source.name}
            </span>
          </Line>
        ) : null}
        {!run.startTimeReliable ? (
          <Line label="Start time">Not reliable, the clock was not set</Line>
        ) : null}
      </dl>
    </Sheet>
  );
}
