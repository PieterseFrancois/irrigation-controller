// SPDX-License-Identifier: MIT
import { CloudRain, Container, Droplet, Droplets, Faucet, Waves } from 'lucide-preact';
import type { IconComponent } from '../buttons/Button';

/**
 * The water icons a source can use. A source stores one of these names. The first is the default.
 * A name that is not in the list falls back to the drop, so an old or odd value never breaks a screen.
 */
export const SOURCE_ICONS: Record<string, IconComponent> = {
  Droplet,
  Droplets,
  CloudRain,
  Waves,
  Container,
  Faucet,
};

export const SOURCE_ICON_NAMES = Object.keys(SOURCE_ICONS);

export function SourceIcon({
  name,
  size = 20,
  class: className,
}: {
  name: string;
  size?: number;
  class?: string;
}) {
  const Icon = SOURCE_ICONS[name] ?? Droplet;
  return <Icon size={size} aria-hidden class={className} />;
}
