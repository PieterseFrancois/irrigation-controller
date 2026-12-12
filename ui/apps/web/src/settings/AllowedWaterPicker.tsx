// SPDX-License-Identifier: MIT
import { SegmentedSwitch, SourceIcon } from '@irrigation/components';
import { AllowedWater } from '@irrigation/api';
import { store } from '../store';
import { allowedWaterHelp, allowedWaterOptions } from './zoneModel';

/**
 * Which water a zone may use: either source, or only one of them, in the user's own names for the
 * sources. With one source there is nothing to choose, so it shows nothing.
 */
export function AllowedWaterPicker({
  value,
  onChange,
}: {
  value: AllowedWater;
  onChange: (value: AllowedWater) => void;
}) {
  const first = store.sourcesById.value.get(1);
  const second = store.sourcesById.value.get(2);
  if (!first || !second || !store.settings.data.value?.dualSource) return null;

  const options = allowedWaterOptions(first, second);
  const icon = (name: string) => <SourceIcon name={name} size={18} />;
  const withLook = options.map((option) => {
    switch (option.value) {
      case AllowedWater.Either:
        return {
          ...option,
          icon: (
            <span class="inline-flex gap-1">
              {icon(first.icon)}
              {icon(second.icon)}
            </span>
          ),
          accent: `linear-gradient(135deg, ${first.colour}, ${second.colour})`,
        };
      case AllowedWater.FirstSourceOnly:
        return { ...option, icon: icon(first.icon), accent: first.colour };
      case AllowedWater.SecondSourceOnly:
        return { ...option, icon: icon(second.icon), accent: second.colour };
    }
  });

  return (
    <div>
      <p class="mb-2 text-overline text-text-muted uppercase">Water this zone may use</p>
      <SegmentedSwitch
        label="Water this zone may use"
        options={withLook}
        value={value}
        onChange={onChange}
      />
      <p class="mt-2 text-secondary text-text-muted">{allowedWaterHelp(value, first, second)}</p>
    </div>
  );
}
