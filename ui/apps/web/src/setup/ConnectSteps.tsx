// SPDX-License-Identifier: MIT
import { Check, Copy, Info, TriangleAlert } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { WifiFailure } from '@irrigation/api';
import { Button, ButtonSize, ButtonVariant } from '@irrigation/components';
import { SetupLayout } from './SetupLayout';
import { JOIN_GIVE_UP_SEC, SetupScreen, addressUrl, failureText, joinProgress } from './setupModel';

/** The page is waiting for the controller to join the network. A bar fills over the wait. */
export function ConnectingStep({
  ssid,
  onCancel,
  onGiveUp,
  banner,
}: {
  ssid: string;
  onCancel: () => void;
  /** Nothing has come back for too long. */
  onGiveUp: () => void;
  banner?: preact.ComponentChildren;
}) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      const sec = (Date.now() - started) / 1000;
      setElapsed(sec);
      if (sec >= JOIN_GIVE_UP_SEC) {
        clearInterval(timer);
        onGiveUp();
      }
    }, 500);
    return () => clearInterval(timer);
  }, []);

  return (
    <SetupLayout
      screen={SetupScreen.Connecting}
      banner={banner}
      actions={
        <>
          <Button block variant={ButtonVariant.Ghost} onClick={onCancel}>
            Cancel
          </Button>
          <p class="text-center text-secondary text-text-muted">
            The controller&apos;s own Wi-Fi stays on until this works.
          </p>
        </>
      }
    >
      <div role="status" class="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <span
          aria-hidden
          class="size-20 animate-spin rounded-[28px] border-[5px] border-edge border-t-text motion-reduce:animate-none"
        />
        <h1 class="text-title">Connecting</h1>
        <p class="max-w-[28ch] text-body text-text-muted">
          Joining {ssid}. This can take up to 30 seconds. Keep this page open.
        </p>
        <div
          role="progressbar"
          aria-label="Connecting"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(joinProgress(elapsed) * 100)}
          class="h-1.5 w-full max-w-[320px] overflow-hidden rounded-full bg-edge"
        >
          <div
            class="h-full rounded-full bg-text transition-[width] duration-500"
            style={{ width: `${joinProgress(elapsed) * 100}%` }}
          />
        </div>
      </div>
    </SetupLayout>
  );
}

/** A join did not work. The page is still connected, so it can say why, and nothing was lost. */
export function FailedStep({
  failure,
  onTryAgain,
  onChooseAnother,
  banner,
}: {
  failure: WifiFailure | undefined;
  onTryAgain: () => void;
  onChooseAnother: () => void;
  banner?: preact.ComponentChildren;
}) {
  const text = failureText(failure);
  return (
    <SetupLayout
      screen={SetupScreen.Failed}
      banner={banner}
      actions={
        <>
          <Button block onClick={onTryAgain}>
            Try again
          </Button>
          <Button block variant={ButtonVariant.Ghost} onClick={onChooseAnother}>
            Choose another network
          </Button>
        </>
      }
    >
      <h1 class="mt-10 text-title md:mt-0">That did not work</h1>
      <p
        role="alert"
        class="flex items-start gap-3 rounded-lg border border-error px-4 py-3 text-body"
      >
        <TriangleAlert size={20} aria-hidden class="mt-0.5 shrink-0 text-error" />
        <span>
          <strong>{text.lead}</strong> {text.advice}
        </span>
      </p>
      <div class="rounded-lg border border-edge bg-glass p-4">
        <p class="text-subheading">Nothing was changed</p>
        <p class="mt-2 text-body text-text-muted">
          Your name and time settings are kept. The controller&apos;s own Wi-Fi is still on.
        </p>
      </div>
    </SetupLayout>
  );
}

/** A line to copy, with a button that says it has been copied. */
export function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The device would not let the page copy. The text is on the screen to be selected.
    }
  }
  return (
    <div class="flex items-center gap-3 rounded-md bg-inset px-4 py-3">
      <div class="min-w-0 flex-1">
        <p class="text-secondary text-text-muted">{label}</p>
        <p class="text-subheading break-all">{value}</p>
      </div>
      <Button
        size={ButtonSize.Slim}
        variant={ButtonVariant.Ghost}
        icon={copied ? Check : Copy}
        ariaLabel={`Copy ${label.toLowerCase()}`}
        onClick={() => void copy()}
      >
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  );
}

/**
 * The controller joined the network and has left its hotspot, so this page is about to stop
 * answering. Nothing here can be live. It says where to find the controller, and that the silence is expected.
 */
export function ConnectedStep({
  ssid,
  address,
  hostName,
}: {
  ssid: string;
  address?: string;
  hostName?: string;
}) {
  return (
    <SetupLayout screen={SetupScreen.Connected}>
      <div class="mt-10 flex flex-col gap-4 md:mt-0">
        <p class="flex items-center gap-3 text-label">
          <span class="flex size-11 items-center justify-center rounded-full bg-light-fill text-on-light">
            <Check size={22} aria-hidden />
          </span>
          Connected
        </p>
        <h1 class="text-title">Now join {ssid} on this device</h1>
      </div>
      <div class="flex flex-col gap-3 rounded-lg border border-edge bg-glass p-4 text-body">
        <p>
          1. Open your device&apos;s Wi-Fi settings and join <strong>{ssid}</strong>.
        </p>
        <p>
          2. Open the controller at{' '}
          {address && hostName ? 'one of these addresses' : 'this address'}.
        </p>
        {address ? <CopyRow label="Address" value={addressUrl(address)} /> : null}
        {hostName ? <CopyRow label="Friendly name" value={addressUrl(hostName)} /> : null}
      </div>
      <p class="flex items-start gap-3 rounded-lg border border-edge bg-inset px-4 py-3 text-body">
        <Info size={20} aria-hidden class="mt-0.5 shrink-0" />
        This page will stop responding now. That is expected. The controller&apos;s own Wi-Fi has
        gone away.
      </p>
      <p class="text-secondary text-text-muted">
        Once you open the controller on your home network, you can set up your zones.
      </p>
    </SetupLayout>
  );
}
