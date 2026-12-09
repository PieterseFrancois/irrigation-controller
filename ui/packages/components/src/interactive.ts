// SPDX-License-Identifier: MIT

/**
 * Classes every tappable control shares: a pointer cursor and a visible keyboard focus ring.
 * Tailwind v4 resets buttons to the default cursor, so the pointer must be added.
 */
export const pressable =
  'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text';
