// SPDX-License-Identifier: MIT
import { Check, Droplet } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { Button, Sheet } from '@irrigation/components';
import { store } from '../store';
import { SetupLayout } from './SetupLayout';
import { SetupScreen } from './setupModel';

const READY = [
  'Your home Wi-Fi name',
  'Your Wi-Fi password',
  'A 2.4 GHz network. Many routers offer both, the controller only uses 2.4 GHz.',
];

/** What to do when setup does not start, or has to start again. */
function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const hotspot = store.wifi.data.value?.hotspotName;
  return (
    <Sheet open={open} onClose={onClose} title="Help">
      <div class="flex flex-col gap-4 text-body">
        <div>
          <p class="text-subheading">Cannot see the controller&apos;s Wi-Fi?</p>
          <p class="mt-1 text-text-muted">
            Check the controller has power. Then look for a Wi-Fi network called{' '}
            <strong class="text-text">{hotspot ?? 'Irrigation-Setup'}</strong> in your device&apos;s
            Wi-Fi settings. Its password is printed on the label on the controller.
          </p>
        </div>
        <div>
          <p class="text-subheading">Start again</p>
          <p class="mt-1 text-text-muted">
            To clear a saved network and set up from the beginning, hold the reset button on the
            controller until its light flashes.
          </p>
        </div>
      </div>
    </Sheet>
  );
}

/** The first screen: what is about to happen, and what to have ready. */
export function WelcomeStep({
  go,
  banner,
  dimmed,
}: {
  go: (screen: SetupScreen) => void;
  banner?: preact.ComponentChildren;
  dimmed?: boolean;
}) {
  const [helping, setHelping] = useState(false);
  return (
    <SetupLayout
      screen={SetupScreen.Welcome}
      banner={banner}
      dimmed={dimmed}
      actions={
        <>
          <Button block onClick={() => go(SetupScreen.Networks)}>
            Start
          </Button>
          <button
            type="button"
            onClick={() => setHelping(true)}
            class="mx-auto min-h-touch cursor-pointer px-4 text-label underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-text"
          >
            Help
          </button>
        </>
      }
    >
      <div class="mt-10 flex flex-col gap-4 md:mt-0">
        <span class="flex size-14 items-center justify-center rounded-lg border border-edge bg-glass">
          <Droplet size={28} aria-hidden />
        </span>
        <h1 class="text-title">Set up your controller</h1>
        <p class="text-body text-text-muted">
          It will join your home Wi-Fi so you can reach it from anywhere at home.
        </p>
      </div>
      <section aria-label="Before you start" class="rounded-lg border border-edge bg-glass p-4">
        <h2 class="mb-3 text-subheading">Before you start, have these ready</h2>
        <ul class="flex flex-col gap-3">
          {READY.map((line) => (
            <li key={line} class="flex items-start gap-3 text-body">
              <Check size={18} aria-hidden class="mt-1 shrink-0" />
              {line}
            </li>
          ))}
        </ul>
      </section>
      <p class="text-secondary text-text-muted">
        This page is shown by the controller itself, so it works without internet.
      </p>
      <HelpSheet open={helping} onClose={() => setHelping(false)} />
    </SetupLayout>
  );
}
