// SPDX-License-Identifier: MIT
import { NameInvalidReason, checkName } from '@irrigation/api';
import { Button, ButtonVariant } from '@irrigation/components';
import { store } from '../store';
import { SetupField } from './SetupField';
import { SetupLayout } from './SetupLayout';
import { SetupScreen, type SetupData } from './setupModel';

const REASONS: Record<NameInvalidReason, string> = {
  [NameInvalidReason.Empty]: 'Type a name, or skip this step.',
  [NameInvalidReason.TooLong]: 'That name is too long.',
  [NameInvalidReason.InvalidCharacter]:
    'That name has a character that is not allowed. Use letters, numbers, spaces and a few marks.',
};

/** Step 4: a name, which is optional. It helps tell controllers apart. */
export function NameStep({
  data,
  setData,
  back,
  banner,
  dimmed,
  onContinue,
}: {
  data: SetupData;
  setData: (data: SetupData) => void;
  back?: () => void;
  banner?: preact.ComponentChildren;
  dimmed?: boolean;
  onContinue: () => void;
}) {
  const maxLength = store.limits.data.value?.nameMaxLength ?? 24;
  const typed = data.name.length > 0;
  const checked = typed ? checkName(data.name, maxLength) : undefined;
  const problem = checked && !checked.ok ? REASONS[checked.reason] : undefined;
  return (
    <SetupLayout
      screen={SetupScreen.Name}
      title="Name your controller"
      onBack={back}
      banner={banner}
      dimmed={dimmed}
      actions={
        <>
          <Button
            block
            disabled={!typed || problem !== undefined}
            onClick={() => {
              if (checked?.ok) setData({ ...data, name: checked.name });
              onContinue();
            }}
          >
            Continue
          </Button>
          <Button
            block
            variant={ButtonVariant.Ghost}
            onClick={() => {
              setData({ ...data, name: '' });
              onContinue();
            }}
          >
            Skip
          </Button>
        </>
      }
    >
      <p class="text-body text-text-muted">Optional. Helps you tell controllers apart.</p>
      <SetupField
        label="Name"
        value={data.name}
        onChange={(name) => setData({ ...data, name })}
        problem={problem}
        hint={`1 to ${maxLength} characters. Letters, numbers, spaces and a few marks.`}
        autoFocus
      />
    </SetupLayout>
  );
}
