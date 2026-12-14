// SPDX-License-Identifier: MIT
import {
  ApiError,
  ErrorCode,
  type ControllerAdapter,
  type MapLayout,
  type SiteMap,
} from '@irrigation/api';
import type { Resource } from '../store';
import { describeError } from './model';

export type MapDeps = {
  controller: Pick<ControllerAdapter, 'saveMapLayout' | 'uploadMapImage'>;
  siteMap: Resource<SiteMap>;
};

/** A picture ready to send, and its width divided by its height. */
export type MapPicture = { blob: Blob; aspect: number };

async function run(deps: MapDeps, action: () => Promise<void>): Promise<string | undefined> {
  try {
    await action();
    return undefined;
  } catch (error) {
    // Someone else changed the map first: show their version, so the next try starts from it.
    if (error instanceof ApiError && error.code === ErrorCode.RevisionMismatch) {
      await deps.siteMap.refresh();
    }
    return describeError(error);
  }
}

/**
 * Save where the zones sit, with the revision this browser last saw. Returns nothing when it
 * worked, or what to tell the person when it did not.
 */
export function saveLayout(deps: MapDeps, layout: MapLayout): Promise<string | undefined> {
  return run(deps, async () => {
    deps.siteMap.set(await deps.controller.saveMapLayout(layout, deps.siteMap.data.value?.rev));
  });
}

/**
 * Send a new picture. The zones stay where they are, as fractions of the picture. The only thing
 * that follows the picture is the layout's aspect, because that is the picture's shape.
 */
export function replacePicture(deps: MapDeps, picture: MapPicture): Promise<string | undefined> {
  return run(deps, async () => {
    deps.siteMap.set(
      await deps.controller.uploadMapImage(picture.blob, deps.siteMap.data.value?.rev),
    );
    const { layout } = deps.siteMap.data.value ?? {};
    if (layout && Math.abs(layout.aspect - picture.aspect) > 1e-6) {
      deps.siteMap.set(
        await deps.controller.saveMapLayout(
          { ...layout, aspect: picture.aspect },
          deps.siteMap.data.value?.rev,
        ),
      );
    }
  });
}

/** "14 of 15 zones placed, 1 left to place". */
export function placedSummary(total: number, placed: number): string {
  if (total === 0) return 'No zones to place yet';
  const left = total - placed;
  const base = `${placed} of ${total} zones placed`;
  return left > 0 ? `${base}, ${left} left to place` : base;
}
