// SPDX-License-Identifier: MIT
import { signal } from '@preact/signals';
import type { EditorState } from './mapEditorState';

/**
 * What was being edited when the editor was left without saving. It is kept in memory, so a
 * stray swipe back does not lose the work: opening the editor again picks it up. It belongs to the
 * revision of the map it started from, and is dropped if the map has changed since.
 */
export const mapDraft = signal<{ baseRev: number; state: EditorState } | undefined>(undefined);
