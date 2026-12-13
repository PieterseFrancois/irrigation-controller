// SPDX-License-Identifier: MIT
import { SegmentedSwitch, SourceIcon } from '@irrigation/components';
import { AllowedWater } from '@irrigation/api';
import { store } from '../store';
import { allowedWaterHelp, allowedWaterOptions } from './zoneModel';

/**
 * The source's colour toned down into the dark of the card, so white words and icons read on it.
 * The source colours are the user's own, so this works for any of them.
 */
function soften(colour: string): string {
  return `color-mix(in srgb, ${colour} 55%, #16301f)`;
}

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
  const icon = (name: string) => <SourceIcon name={name} size={16} />;
  const icons = (...names: string[]) => (
    <span class="inline-flex items-center gap-1.5">{names.map((name) => icon(name))}</span>
  );
  const withLook = options.map((option) => {
    switch (option.value) {
      case AllowedWater.Either:
        return {
          ...option,
          icon: icons(first.icon, second.icon),
          accent: `linear-gradient(90deg, ${soften(first.colour)}, ${soften(second.colour)})`,
        };
      case AllowedWater.FirstSourceOnly:
        return { ...option, icon: icons(first.icon), accent: soften(first.colour) };
      case AllowedWater.SecondSourceOnly:
        return { ...option, icon: icons(second.icon), accent: soften(second.colour) };
    }
  });

  return (
    <div>
      <p class="mb-2 text-overline text-text-muted uppercase">Water this zone may use</p>
      <SegmentedSwitch
        label="Water this zone may use"
        options={withLook}
        fill
        value={value}
        onChange={onChange}
      />
      <p class="mt-2 text-secondary text-text-muted">{allowedWaterHelp(value, first, second)}</p>
    </div>
  );
}
