// SPDX-License-Identifier: MIT
import { describe, expect, it, vi } from 'vitest';
import { ApiError, ErrorCode, MapShape, type MapLayout, type SiteMap } from '@irrigation/api';
import { createResource } from '../store/resource';
import { placedSummary, replacePicture, saveLayout } from './mapChanges';

const layout: MapLayout = {
  aspect: 1,
  zones: [
    {
      zoneId: 1,
      shape: MapShape.Box,
      points: [
        { x: 0.1, y: 0.1 },
        { x: 0.2, y: 0.1 },
        { x: 0.2, y: 0.2 },
        { x: 0.1, y: 0.2 },
      ],
    },
  ],
};

function setup(first: SiteMap = { present: true, rev: 3, layout }) {
  const siteMap = createResource<SiteMap>(() => Promise.resolve(first));
  siteMap.set(first);
  const saveMapLayout = vi.fn((next: MapLayout, rev?: number) =>
    Promise.resolve<SiteMap>({ present: true, rev: (rev ?? 0) + 1, layout: next }),
  );
  const uploadMapImage = vi.fn((_blob: Blob, rev?: number) =>
    Promise.resolve<SiteMap>({ present: true, rev: (rev ?? 0) + 1, layout: first.layout }),
  );
  return {
    deps: { controller: { saveMapLayout, uploadMapImage }, siteMap },
    saveMapLayout,
    uploadMapImage,
  };
}

describe('saving the layout', () => {
  it('sends the revision it last saw and keeps what comes back', async () => {
    const { deps, saveMapLayout } = setup();
    const next = { ...layout, aspect: 1.5 };
    expect(await saveLayout(deps, next)).toBeUndefined();
    expect(saveMapLayout).toHaveBeenCalledWith(next, 3);
    expect(deps.siteMap.data.value).toEqual({ present: true, rev: 4, layout: next });
  });

  it('says what went wrong and reads the map again when it was changed elsewhere', async () => {
    const { deps, saveMapLayout } = setup();
    saveMapLayout.mockRejectedValueOnce(
      new ApiError(412, {
        code: ErrorCode.RevisionMismatch,
        message: 'This was changed elsewhere.',
      }),
    );
    const refresh = vi.spyOn(deps.siteMap, 'refresh');
    expect(await saveLayout(deps, layout)).toBe(
      'This was changed somewhere else. It has been reloaded, so please try again.',
    );
    expect(refresh).toHaveBeenCalled();
  });
});

describe('replacing the picture', () => {
  it('sends the picture and leaves the layout alone when the shape is the same', async () => {
    const { deps, uploadMapImage, saveMapLayout } = setup();
    expect(await replacePicture(deps, { blob: new Blob(['x']), aspect: 1 })).toBeUndefined();
    expect(uploadMapImage).toHaveBeenCalledWith(expect.any(Blob), 3);
    expect(saveMapLayout).not.toHaveBeenCalled();
  });

  it('keeps every zone where it is and only follows the new shape of the picture', async () => {
    const { deps, saveMapLayout } = setup();
    await replacePicture(deps, { blob: new Blob(['x']), aspect: 0.75 });
    expect(saveMapLayout).toHaveBeenCalledWith({ ...layout, aspect: 0.75 }, 4);
    expect(deps.siteMap.data.value?.layout.zones).toEqual(layout.zones);
    expect(deps.siteMap.data.value?.layout.aspect).toBe(0.75);
  });

  it('reports a failure to send', async () => {
    const { deps, uploadMapImage } = setup();
    uploadMapImage.mockRejectedValueOnce(
      new ApiError(400, { code: ErrorCode.InvalidValue, message: 'The picture is empty.' }),
    );
    expect(await replacePicture(deps, { blob: new Blob(['x']), aspect: 1 })).toBe(
      'The picture is empty.',
    );
  });
});

describe('the placed summary', () => {
  it('says how many are placed and how many are left', () => {
    expect(placedSummary(15, 14)).toBe('14 of 15 zones placed, 1 left to place');
    expect(placedSummary(15, 12)).toBe('12 of 15 zones placed, 3 left to place');
  });

  it('has nothing left to say when all are placed', () => {
    expect(placedSummary(15, 15)).toBe('15 of 15 zones placed');
  });

  it('copes with no zones', () => {
    expect(placedSummary(0, 0)).toBe('No zones to place yet');
  });
});
