// SPDX-License-Identifier: MIT
import { Check } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { WifiFailure, WifiJoinState } from '@irrigation/api';
import { Button, ButtonVariant, Notice, NoticeTone, Sheet } from '@irrigation/components';
import { controller } from '../lib/controller';
import { CopyRow } from '../setup/ConnectSteps';
import { HiddenFields, useNetworkChoices } from '../setup/NetworkSteps';
import { ChosenNetwork, PasswordFields } from '../setup/PasswordStep';
import {
  EMPTY_SETUP,
  JOIN_GIVE_UP_SEC,
  addressUrl,
  chooseNetwork,
  failureText,
  passwordProblem,
  ssidProblem,
  typeNetwork,
  type SetupData,
} from '../setup/setupModel';
import { store } from '../store';
import { describeError } from './model';

enum View {
  Choose = 'Choose',
  Hidden = 'Hidden',
  Password = 'Password',
  Review = 'Review',
  Connecting = 'Connecting',
  Failed = 'Failed',
  Connected = 'Connected',
}

const HEADINGS: Record<View, string> = {
  [View.Choose]: 'Choose a network',
  [View.Hidden]: 'Hidden network',
  [View.Password]: 'Enter the password',
  [View.Review]: 'Check and connect',
  [View.Connecting]: 'Connecting',
  [View.Failed]: 'Did not work',
  [View.Connected]: 'Connected',
};

const KEEPS =
  'The controller keeps its current network until the new one works. Anything running keeps running and schedules carry on.';

/**
 * Move the controller to another network from the Controller page. The controller stays on the old
 * network until the new one works, so a wrong password strands nothing. When it does move, its
 * address changes and this page will stop answering, so the last screen says where to look.
 */
export function ChangeNetworkSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Change network">
      {open ? <ChangeNetworkForm onDone={onClose} /> : null}
    </Sheet>
  );
}

function ChangeNetworkForm({ onDone }: { onDone: () => void }) {
  const current = store.controllerInfo.data.value?.wifi.ssid ?? 'its network';
  const online = store.online.value;
  const wifi = store.wifi.data.value;
  const [view, setView] = useState(View.Choose);
  const [data, setData] = useState<SetupData>(EMPTY_SETUP);
  const [shown, setShown] = useState(false);
  const [failure, setFailure] = useState<WifiFailure | undefined>();
  const [problem, setProblem] = useState<string | undefined>();
  const [passwordWrong, setPasswordWrong] = useState(false);
  const [busy, setBusy] = useState(false);

  // While connecting, the controller says how it went.
  useEffect(() => {
    if (view !== View.Connecting || !wifi) return;
    if (wifi.join === WifiJoinState.Failed) {
      setFailure(wifi.failure);
      setView(View.Failed);
    } else if (wifi.join === WifiJoinState.Joined) {
      setView(View.Connected);
    }
  }, [wifi, view]);

  // And if it says nothing for too long, the wait ends.
  useEffect(() => {
    if (view !== View.Connecting) return;
    const timer = setTimeout(() => {
      void controller.cancelWifi().catch(() => undefined);
      setFailure(WifiFailure.TimedOut);
      setView(View.Failed);
    }, JOIN_GIVE_UP_SEC * 1000);
    return () => clearTimeout(timer);
  }, [view]);

  const choices = useNetworkChoices({
    chosen: data.hidden ? undefined : data.ssid,
    onChoose: (n) => {
      const next = chooseNetwork(data, n);
      setData(next);
      setPasswordWrong(false);
      setView(next.secured ? View.Password : View.Review);
    },
    onHidden: () => setView(View.Hidden),
  });

  async function join(): Promise<void> {
    setBusy(true);
    setProblem(undefined);
    try {
      store.wifi.set(
        await controller.joinWifi({
          ssid: data.ssid,
          ...(data.secured ? { password: data.password } : {}),
        }),
      );
      setView(View.Connecting);
    } catch (error) {
      setProblem(describeError(error));
      setView(View.Review);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(): Promise<void> {
    try {
      store.wifi.set(await controller.cancelWifi());
    } catch {
      // Already over. The person goes back either way.
    }
    setView(View.Review);
  }

  const heading = <p class="mb-3 text-subheading">{HEADINGS[view]}</p>;
  const keeps = <Notice tone={NoticeTone.Info}>{KEEPS}</Notice>;

  return (
    <div class="flex flex-col gap-4">
      {view !== View.Connected && view !== View.Failed ? heading : null}

      {view === View.Choose ? (
        <>
          {keeps}
          {choices.content}
          <div class="flex flex-col gap-3">{choices.actions}</div>
        </>
      ) : null}

      {view === View.Hidden ? (
        <>
          <HiddenFields
            ssid={data.hidden ? data.ssid : ''}
            secured={data.secured}
            onChange={(next) => setData(typeNetwork(data, next.ssid, next.secured))}
          />
          <Button
            block
            disabled={ssidProblem(data.ssid) !== undefined}
            onClick={() => setView(data.secured ? View.Password : View.Review)}
          >
            Continue
          </Button>
        </>
      ) : null}

      {view === View.Password ? (
        <>
          <ChosenNetwork data={data} />
          {passwordWrong ? (
            <Notice tone={NoticeTone.Error}>
              That password did not work. Check it and try again. Passwords are case sensitive.
            </Notice>
          ) : null}
          <PasswordFields
            password={data.password}
            onChange={(password) => setData({ ...data, password })}
            problem={passwordWrong ? 'wrong' : undefined}
            shown={shown || passwordWrong}
            onShown={setShown}
          />
          <Button
            block
            disabled={passwordProblem(data.password) !== undefined}
            onClick={() => setView(View.Review)}
          >
            Continue
          </Button>
        </>
      ) : null}

      {view === View.Review ? (
        <>
          <div class="rounded-lg border border-edge bg-glass px-4 py-3">
            <p class="text-secondary text-text-muted">New network</p>
            <p class="text-subheading break-words">{data.ssid}</p>
          </div>
          {keeps}
          {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
          <Button block disabled={busy || !online} onClick={() => void join()}>
            Connect
          </Button>
        </>
      ) : null}

      {view === View.Connecting ? (
        <div role="status" class="flex flex-col items-center gap-4 py-6 text-center">
          <span
            aria-hidden
            class="size-16 animate-spin rounded-[22px] border-4 border-edge border-t-text motion-reduce:animate-none"
          />
          <p class="text-heading">Connecting to {data.ssid}</p>
          <p class="text-body text-text-muted">
            Up to 30 seconds. You are still on the old network until this works.
          </p>
          <div class="w-full pt-4">
            <Button block variant={ButtonVariant.Ghost} onClick={() => void cancel()}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {view === View.Failed ? (
        <>
          <p class="text-subheading">{HEADINGS[View.Failed]}</p>
          <p role="alert" class="rounded-lg border border-error px-4 py-3 text-body">
            <strong>{failureText(failure).lead}</strong> The controller is still on {current} and
            nothing has changed.
          </p>
          <p class="text-body text-text-muted">{failureText(failure).advice}</p>
          <div class="flex flex-col gap-3">
            <Button
              block
              onClick={() => {
                if (failure === WifiFailure.WrongPassword && data.secured) {
                  setPasswordWrong(true);
                  setView(View.Password);
                } else void join();
              }}
            >
              Try again
            </Button>
            <Button
              block
              variant={ButtonVariant.Ghost}
              onClick={() => {
                setPasswordWrong(false);
                setView(View.Choose);
              }}
            >
              Choose another network
            </Button>
          </div>
        </>
      ) : null}

      {view === View.Connected ? (
        <>
          <p class="flex items-center gap-2 text-subheading">
            <Check size={18} aria-hidden />
            Connected
          </p>
          <p class="text-heading">The controller has joined {wifi?.ssid ?? data.ssid}</p>
          <p class="text-body text-text-muted">
            Join <strong class="text-text">{wifi?.ssid ?? data.ssid}</strong> on this device, then
            open the new address. This page will stop responding, which is expected.
          </p>
          <div class="flex flex-col gap-3">
            {wifi?.address ? <CopyRow label="Address" value={addressUrl(wifi.address)} /> : null}
            {wifi?.hostName ? (
              <CopyRow label="Friendly name" value={addressUrl(wifi.hostName)} />
            ) : null}
          </div>
          <Button block onClick={onDone}>
            Done
          </Button>
        </>
      ) : null}
    </div>
  );
}
