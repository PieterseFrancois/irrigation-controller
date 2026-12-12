// SPDX-License-Identifier: MIT
import { NameInvalidReason } from './types';

/**
 * What a name may contain: letters (accents included), digits, spaces and ' - & . ( ) /.
 * The controller checks this for every name, and the screens check it first so a person rarely sees
 * the controller refuse one.
 */
export const NAME_PATTERN = /^[\p{L}\p{N} '\-&.()/]+$/u;

/** The longest name, unless the controller says otherwise in its limits. */
export const DEFAULT_NAME_MAX_LENGTH = 24;

export type NameCheck = { ok: true; name: string } | { ok: false; reason: NameInvalidReason };

/** Tidy a name: no spaces at either end, and runs of spaces become one. Nothing else is changed. */
export function tidyName(raw: string): string {
  return raw.trim().replace(/ {2,}/g, ' ');
}

/**
 * Check a name, after tidying it. A name that breaks the rules is rejected and never altered, so
 * what is saved is exactly what the person typed apart from the spaces.
 */
export function checkName(raw: string, maxLength = DEFAULT_NAME_MAX_LENGTH): NameCheck {
  const name = tidyName(raw);
  if (name.length === 0) return { ok: false, reason: NameInvalidReason.Empty };
  if (name.length > maxLength) return { ok: false, reason: NameInvalidReason.TooLong };
  if (!NAME_PATTERN.test(name)) return { ok: false, reason: NameInvalidReason.InvalidCharacter };
  return { ok: true, name };
}
