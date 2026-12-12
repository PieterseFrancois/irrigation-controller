// SPDX-License-Identifier: MIT
import {
  ApiError,
  ErrorCode,
  type ControllerAdapter,
  type Settings,
  type SettingsUpdate,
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
