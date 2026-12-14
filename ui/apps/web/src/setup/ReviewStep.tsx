// SPDX-License-Identifier: MIT
import { Info } from 'lucide-preact';
import { Button, Notice, NoticeTone, fullDateLabel } from '@irrigation/components';
import { store } from '../store';
import { findTimeZone, timeZoneLabel } from '../settings/timeZones';
import { SetupLayout } from './SetupLayout';
import { SetupScreen, type SetupData } from './setupModel';

function Row({ label, value, onChange }: { label: string; value: string; onChange: () => void }) {
  return (
    <div class="flex items-center justify-between gap-3 py-3">
      <div class="min-w-0">
        <p class="text-secondary text-text-muted">{label}</p>
        <p class="text-subheading break-words">{value}</p>
      </div>
      <button
        type="button"
        onClick={onChange}
        aria-label={`Change ${label.toLowerCase()}`}
        class="min-h-touch shrink-0 cursor-pointer px-2 text-label underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-text"
      >
        Change
      </button>
    </div>
  );
}

/** What was chosen, to be checked before it is sent. Each line can be changed, and returns here. */
export function ReviewStep({
  data,
  back,
  edit,
  problem,
  busy,
  banner,
  dimmed,
  onConnect,
}: {
  data: SetupData;
  back?: () => void;
  /** Go to a screen to change one thing. It comes back to this review. */
  edit: (screen: SetupScreen) => void;
  /** Something that stopped the sending, such as the clock being refused. */
  problem?: string;
  busy: boolean;
  banner?: preact.ComponentChildren;
  dimmed?: boolean;
  onConnect: () => void;
}) {
  const zone = data.zoneName ? findTimeZone(data.zoneName) : undefined;
  const zoneText = zone ? timeZoneLabel(zone, store.nowSec.value) : (data.zoneName ?? 'Not chosen');
  const timeText = `${data.time}, ${fullDateLabel(data.date).replace(/^\w+ /, '')}`;
  return (
    <SetupLayout
      screen={SetupScreen.Review}
      title="Check and connect"
      onBack={back}
      banner={banner}
      dimmed={dimmed}
      actions={
        <Button block disabled={busy} onClick={onConnect}>
          {busy ? 'Sending' : 'Connect'}
        </Button>
      }
    >
      <div class="divide-y divide-edge rounded-lg border border-edge bg-glass px-4">
        <Row label="Network" value={data.ssid} onChange={() => edit(SetupScreen.Networks)} />
        <Row label="Time zone" value={zoneText} onChange={() => edit(SetupScreen.Zone)} />
        <Row label="Time" value={timeText} onChange={() => edit(SetupScreen.Time)} />
        <Row
          label="Name"
          value={data.name || 'Not named'}
          onChange={() => edit(SetupScreen.Name)}
        />
      </div>
      {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
      <p class="flex items-start gap-3 rounded-lg border border-edge bg-inset px-4 py-3 text-body">
        <Info size={20} aria-hidden class="mt-0.5 shrink-0" />
        When you connect, your device will lose the controller for a moment. That is expected.
      </p>
    </SetupLayout>
  );
}
