// SPDX-License-Identifier: MIT
import {
  ApiError,
  ErrorCode,
  type ControllerAdapter,
  type OutputInfo,
  type Settings,
  type SettingsUpdate,
  type Source,
  type SourceId,
  type SourceUpdate,
} from '@irrigation/api';
import type { Resource } from '../store';
import { describeError } from './model';

export type SettingsDeps = {
  controller: Pick<ControllerAdapter, 'updateSettings'>;
  settings: Resource<Settings>;
};

/**
 * Save a change to the settings. It is sent with the revision this browser last saw, so a change
 * made on another phone in the meantime is refused and not overwritten. Returns nothing when it
 * worked, or what to tell the person when it did not.
 */
export async function changeSettings(
  { controller, settings }: SettingsDeps,
  patch: SettingsUpdate,
): Promise<string | undefined> {
  try {
    settings.set(await controller.updateSettings(patch, settings.data.value?.rev));
    return undefined;
  } catch (error) {
    // Someone else changed it first: show their version, so the next try starts from it.
    if (error instanceof ApiError && error.code === ErrorCode.RevisionMismatch) {
      await settings.refresh();
    }
    return describeError(error);
  }
}

export type SourceDeps = {
  controller: Pick<ControllerAdapter, 'updateSource'>;
  sources: Resource<Source[]>;
  /** Refreshed after a change, because a source's output is shown as used in the output list. */
  outputs?: Resource<OutputInfo[]>;
};

/**
 * Save a change to one water source, with the revision this browser last saw. Returns nothing when
 * it worked, or what to tell the person when it did not.
 */
export async function changeSource(
  { controller, sources, outputs }: SourceDeps,
  id: SourceId,
  patch: SourceUpdate,
): Promise<string | undefined> {
  const rev = sources.data.value?.find((s) => s.id === id)?.rev;
  try {
    const saved = await controller.updateSource(id, patch, rev);
    sources.update((list) => list.map((s) => (s.id === id ? saved : s)));
    await outputs?.refresh();
    return undefined;
  } catch (error) {
    if (error instanceof ApiError && error.code === ErrorCode.RevisionMismatch) {
      await sources.refresh();
    }
    return describeError(error);
  }
}
