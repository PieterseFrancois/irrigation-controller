// SPDX-License-Identifier: MIT
import { Eye, EyeOff, Lock } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { Button, Notice, NoticeTone } from '@irrigation/components';
import { SignalBars } from '../settings/SignalBars';
import { signalQuality } from '../settings/controllerModel';
import { SetupField } from './SetupField';
import { SetupLayout } from './SetupLayout';
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  SetupScreen,
  passwordProblem,
  type SetupData,
} from './setupModel';

/** The network chosen, as a card: its name, its signal when known, and a padlock. */
export function ChosenNetwork({ data }: { data: Pick<SetupData, 'ssid' | 'rssi' | 'secured'> }) {
  return (
    <div class="flex min-h-14 items-center gap-3 rounded-lg border border-edge bg-glass px-4 py-3">
      {data.rssi !== undefined ? <SignalBars bars={signalQuality(data.rssi).bars} /> : null}
      <span class="min-w-0 flex-1 truncate text-subheading">{data.ssid}</span>
      {data.secured ? <Lock size={18} aria-hidden class="shrink-0" /> : null}
    </div>
  );
}

/** The password field with Show and Hide, and what a password may be. Used in the setup and in Change network. */
export function PasswordFields({
  password,
  onChange,
  problem,
  shown,
  onShown,
}: {
  password: string;
  onChange: (password: string) => void;
  /** Something said to be wrong, which outlines the field. */
  problem?: string;
  shown: boolean;
  onShown: (shown: boolean) => void;
}) {
  return (
    <>
      <SetupField
        label="Wi-Fi password"
        type={shown ? 'text' : 'password'}
        value={password}
        onChange={onChange}
        autoComplete="current-password"
        invalid={problem !== undefined}
        hint={`${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`}
        autoFocus
        trailing={
          <button
            type="button"
            onClick={() => onShown(!shown)}
            aria-pressed={shown}
            class="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-label focus-visible:outline-2 focus-visible:outline-text"
          >
            {shown ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
            {shown ? 'Hide' : 'Show'}
          </button>
        }
      />
      <p class="text-secondary text-text-muted">
        The password is stored only on the controller. It is never shown again.
      </p>
    </>
  );
}

type Props = {
  data: SetupData;
  setData: (data: SetupData) => void;
  go: (screen: SetupScreen) => void;
  back?: () => void;
  /** A problem from the last attempt, shown above the field. */
  problem?: string;
  banner?: preact.ComponentChildren;
  dimmed?: boolean;
  /** Where Continue goes. */
  onContinue: () => void;
};

/** Step 1, second half: the password of a secured network. */
export function PasswordStep({ data, setData, back, problem, banner, dimmed, onContinue }: Props) {
  const [shown, setShown] = useState(problem !== undefined);
  const invalid = passwordProblem(data.password);
  return (
    <SetupLayout
      screen={SetupScreen.Password}
      title="Enter the password"
      onBack={back}
      banner={banner}
      dimmed={dimmed}
      actions={
        <Button block disabled={invalid !== undefined} onClick={onContinue}>
          Continue
        </Button>
      }
    >
      <ChosenNetwork data={data} />
      {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
      <PasswordFields
        password={data.password}
        onChange={(password) => setData({ ...data, password })}
        problem={problem}
        shown={shown}
        onShown={setShown}
      />
    </SetupLayout>
  );
}
