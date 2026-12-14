// SPDX-License-Identifier: MIT
import { RotateCw } from 'lucide-preact';
import { Button, ButtonVariant, Notice, NoticeTone, SegmentedSwitch } from '@irrigation/components';
import type { WifiNetwork } from '@irrigation/api';
import { NetworkList, NetworkSkeleton } from './NetworkList';
import { SetupField } from './SetupField';
import { SetupLayout } from './SetupLayout';
import {
  SetupScreen,
  SSID_MAX,
  afterNetwork,
  backFrom,
  chooseNetwork,
  ssidProblem,
  typeNetwork,
  type SetupData,
} from './setupModel';
import { ScanState, useNetworkScan } from './useNetworkScan';

type StepProps = {
  data: SetupData;
  setData: (data: SetupData) => void;
  go: (screen: SetupScreen) => void;
  back?: () => void;
  banner?: preact.ComponentChildren;
  dimmed?: boolean;
};

const BAND_NOTE = 'Only 2.4 GHz networks are shown. Strongest first.';

/**
 * The scan and the list of networks, as bare content and the buttons that go with it, so the setup and
 * the Change network sheet can each put them in their own frame.
 */
export function useNetworkChoices({
  chosen,
  onChoose,
  onHidden,
}: {
  /** The name of the network already picked, which is outlined. */
  chosen?: string;
  onChoose: (network: WifiNetwork) => void;
  onHidden: () => void;
}): { content: preact.ComponentChildren; actions: preact.ComponentChildren } {
  const { state, networks, scan } = useNetworkScan();
  const scanning = state === ScanState.Scanning;

  const actions =
    state === ScanState.Found || scanning ? (
      <>
        <Button block variant={ButtonVariant.Ghost} onClick={onHidden}>
          My network is not listed
        </Button>
        <Button
          block
          variant={ButtonVariant.Ghost}
          icon={RotateCw}
          disabled={scanning}
          onClick={scan}
        >
          {scanning ? 'Scanning...' : 'Scan again'}
        </Button>
      </>
    ) : (
      <>
        <Button block icon={state === ScanState.Empty ? RotateCw : undefined} onClick={scan}>
          {state === ScanState.Empty ? 'Scan again' : 'Try again'}
        </Button>
        <Button block variant={ButtonVariant.Ghost} onClick={onHidden}>
          My network is not listed
        </Button>
      </>
    );

  const content = (
    <>
      {scanning ? (
        <>
          <Notice tone={NoticeTone.Info}>
            Scanning. This page may pause for a few seconds and then come back. That is normal, your
            setup is safe.
          </Notice>
          <NetworkSkeleton />
        </>
      ) : null}
      {state === ScanState.Found ? (
        <NetworkList networks={networks} chosen={chosen} onChoose={onChoose} />
      ) : null}
      {state === ScanState.Empty ? (
        <div class="rounded-lg border border-edge bg-glass p-4">
          <p class="text-subheading">No networks found</p>
          <p class="mt-2 text-body text-text-muted">
            Move the controller closer to your router and try again. Remember it can only see 2.4
            GHz networks.
          </p>
        </div>
      ) : null}
      {state === ScanState.Failed ? (
        <Notice tone={NoticeTone.Error}>
          The scan did not finish. Nothing has been changed. Try again.
        </Notice>
      ) : null}
      <p class="text-secondary text-text-muted">{BAND_NOTE}</p>
    </>
  );
  return { content, actions };
}

/** Step 1: the networks the controller can see. */
export function NetworksStep({ data, setData, go, back, banner, dimmed }: StepProps) {
  const { content, actions } = useNetworkChoices({
    chosen: data.hidden ? undefined : data.ssid,
    onChoose: (n) => {
      const next = chooseNetwork(data, n);
      setData(next);
      go(afterNetwork(next));
    },
    onHidden: () => go(SetupScreen.Hidden),
  });
  return (
    <SetupLayout
      screen={SetupScreen.Networks}
      title="Choose your network"
      onBack={back}
      banner={banner}
      dimmed={dimmed}
      actions={actions}
    >
      {content}
    </SetupLayout>
  );
}

const SECURITY = [
  { value: 'Secured', label: 'Secured' },
  { value: 'Open', label: 'Open' },
];

/** The name of a network that is not in the list, and whether it has a password. Bare, for the setup and the sheet. */
export function HiddenFields({
  ssid,
  secured,
  onChange,
}: {
  ssid: string;
  secured: boolean;
  onChange: (next: { ssid: string; secured: boolean }) => void;
}) {
  const problem = ssid.length > 0 ? ssidProblem(ssid) : undefined;
  return (
    <>
      <p class="text-body text-text-muted">
        Enter the name exactly as your router shows it, including capital letters.
      </p>
      <SetupField
        label="Network name"
        value={ssid}
        onChange={(next) => onChange({ ssid: next, secured })}
        problem={problem}
        hint={`Up to ${SSID_MAX} characters.`}
        autoFocus
      />
      <div>
        <p class="mb-2 text-label text-text-muted">Security</p>
        <SegmentedSwitch
          options={SECURITY}
          value={secured ? 'Secured' : 'Open'}
          onChange={(v) => onChange({ ssid, secured: v === 'Secured' })}
          label="Security"
          fill
        />
      </div>
      {!secured ? (
        <Notice tone={NoticeTone.Warning}>
          Open networks have no password. Anyone nearby could join them, so only choose this if you
          are sure.
        </Notice>
      ) : null}
    </>
  );
}

/** A network that is not in the list: its name by hand, and whether it has a password. */
export function HiddenStep({ data, setData, go, back, banner, dimmed }: StepProps) {
  const valid = ssidProblem(data.ssid) === undefined;
  return (
    <SetupLayout
      screen={SetupScreen.Hidden}
      title="Hidden network"
      onBack={back ?? (() => go(backFrom(SetupScreen.Hidden, data) ?? SetupScreen.Networks))}
      banner={banner}
      dimmed={dimmed}
      actions={
        <Button
          block
          disabled={!valid}
          onClick={() => {
            const next = typeNetwork(data, data.ssid, data.secured);
            setData(next);
            go(afterNetwork(next));
          }}
        >
          Continue
        </Button>
      }
    >
      <HiddenFields
        ssid={data.hidden ? data.ssid : ''}
        secured={data.secured}
        onChange={(next) => setData(typeNetwork(data, next.ssid, next.secured))}
      />
    </SetupLayout>
  );
}
