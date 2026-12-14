// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  BlankShape,
  CropShape,
  cropAspect,
  dragCropCorner,
  encodeUnder,
  initialCrop,
  isAcceptedPicture,
  moveCrop,
  outputSize,
  blankSize,
  reshapeCrop,
  rotatedSize,
  turnQuarter,
  type Rect,
} from './mapImage';

const wide = { width: 4000, height: 3000 };
const closeTo = (actual: number, expected: number) => expect(actual).toBeCloseTo(expected, 6);

describe('which files are taken', () => {
  it('takes PNG and JPG, written either way', () => {
    expect(isAcceptedPicture({ type: 'image/png' })).toBe(true);
    expect(isAcceptedPicture({ type: 'image/jpeg' })).toBe(true);
    expect(isAcceptedPicture({ type: '', name: 'garden.JPG' })).toBe(true);
    expect(isAcceptedPicture({ type: '', name: 'garden.jpeg' })).toBe(true);
    expect(isAcceptedPicture({ type: '', name: 'garden.png' })).toBe(true);
  });

  it('refuses everything else', () => {
    expect(isAcceptedPicture({ type: 'application/pdf' })).toBe(false);
    expect(isAcceptedPicture({ type: 'image/gif' })).toBe(false);
    expect(isAcceptedPicture({ type: '', name: 'plan.pdf' })).toBe(false);
    expect(isAcceptedPicture({ type: '' })).toBe(false);
  });
});

describe('turning the picture', () => {
  it('swaps width and height on a quarter turn', () => {
    expect(rotatedSize(wide, 0)).toEqual(wide);
    expect(rotatedSize(wide, 90)).toEqual({ width: 3000, height: 4000 });
    expect(rotatedSize(wide, 180)).toEqual(wide);
    expect(rotatedSize(wide, 270)).toEqual({ width: 3000, height: 4000 });
  });

  it('goes round in quarter turns', () => {
    expect(turnQuarter(0, 90)).toBe(90);
    expect(turnQuarter(270, 90)).toBe(0);
    expect(turnQuarter(0, -90)).toBe(270);
    expect(turnQuarter(90, -90)).toBe(0);
  });
});

describe('the first crop', () => {
  it('is the biggest square in the middle', () => {
    expect(initialCrop(wide, CropShape.Square)).toEqual({
      x: 500,
      y: 0,
      width: 3000,
      height: 3000,
    });
  });

  it('is the biggest portrait, three wide to four tall, in the middle', () => {
    const crop = initialCrop(wide, CropShape.Portrait);
    closeTo(crop.height, 3000);
    closeTo(crop.width, 2250);
    closeTo(crop.x, 875);
  });

  it('is the whole picture for Free', () => {
    expect(initialCrop(wide, CropShape.Free)).toEqual({ x: 0, y: 0, width: 4000, height: 3000 });
  });

  it('fits a picture that is taller than the shape', () => {
    const tall = { width: 1000, height: 4000 };
    expect(initialCrop(tall, CropShape.Square)).toEqual({
      x: 0,
      y: 1500,
      width: 1000,
      height: 1000,
    });
  });
});

describe('changing the crop shape', () => {
  it('keeps the same middle and about the same area', () => {
    const free: Rect = { x: 1000, y: 500, width: 2000, height: 1000 };
    const square = reshapeCrop(free, wide, CropShape.Square);
    closeTo(square.width, square.height);
    closeTo(square.x + square.width / 2, 2000);
    closeTo(square.y + square.height / 2, 1000);
    closeTo(square.width * square.height, 2_000_000);
  });

  it('stays inside the picture', () => {
    const nearEdge: Rect = { x: 3000, y: 2000, width: 1000, height: 1000 };
    const portrait = reshapeCrop(nearEdge, wide, CropShape.Portrait);
    expect(portrait.x).toBeGreaterThanOrEqual(0);
    expect(portrait.x + portrait.width).toBeLessThanOrEqual(4000 + 1e-6);
    expect(portrait.y + portrait.height).toBeLessThanOrEqual(3000 + 1e-6);
  });

  it('leaves the crop as it is for Free', () => {
    const crop: Rect = { x: 10, y: 20, width: 300, height: 200 };
    expect(reshapeCrop(crop, wide, CropShape.Free)).toBe(crop);
  });
});

describe('moving the crop', () => {
  it('slides and stops at the edges', () => {
    const crop: Rect = { x: 500, y: 0, width: 3000, height: 3000 };
    expect(moveCrop(crop, 100, 0, wide).x).toBe(600);
    expect(moveCrop(crop, 9999, 50, wide)).toEqual({ x: 1000, y: 0, width: 3000, height: 3000 });
    expect(moveCrop(crop, -9999, 0, wide).x).toBe(0);
  });
});

describe('dragging a corner of the crop', () => {
  const crop: Rect = { x: 1000, y: 1000, width: 1000, height: 1000 };

  it('moves a Free corner anywhere and keeps the opposite corner', () => {
    const next = dragCropCorner(crop, 'BottomRight', { x: 3000, y: 1500 }, wide, CropShape.Free);
    expect(next).toEqual({ x: 1000, y: 1000, width: 2000, height: 500 });
  });

  it('works from the top left corner too', () => {
    const next = dragCropCorner(crop, 'TopLeft', { x: 500, y: 200 }, wide, CropShape.Free);
    expect(next).toEqual({ x: 500, y: 200, width: 1500, height: 1800 });
  });

  it('keeps a square square, following the bigger move', () => {
    const next = dragCropCorner(crop, 'BottomRight', { x: 2800, y: 1400 }, wide, CropShape.Square);
    expect(next).toEqual({ x: 1000, y: 1000, width: 1800, height: 1800 });
  });

  it('keeps a portrait three to four', () => {
    const next = dragCropCorner(
      crop,
      'BottomRight',
      { x: 1900, y: 3000 },
      wide,
      CropShape.Portrait,
    );
    closeTo(next.width / next.height, 3 / 4);
  });

  it('stops at the edge of the picture and keeps its shape', () => {
    const next = dragCropCorner(crop, 'BottomRight', { x: 9000, y: 9000 }, wide, CropShape.Square);
    closeTo(next.width, next.height);
    expect(next.x + next.width).toBeLessThanOrEqual(4000 + 1e-6);
    expect(next.y + next.height).toBeLessThanOrEqual(3000 + 1e-6);
    expect(next.x).toBe(1000);
  });

  it('does not go smaller than a tenth of the shorter side', () => {
    const next = dragCropCorner(crop, 'BottomRight', { x: 1001, y: 1001 }, wide, CropShape.Free);
    expect(next.width).toBe(300);
    expect(next.height).toBe(300);
  });

  it('can be dragged past the anchor to the other side', () => {
    const next = dragCropCorner(crop, 'BottomRight', { x: 400, y: 1800 }, wide, CropShape.Free);
    expect(next.width).toBe(600);
    expect(next.x).toBe(1000);
  });
});

describe('the picture that is sent', () => {
  it('is the crop shrunk to 1280 on its longest side', () => {
    expect(outputSize({ x: 0, y: 0, width: 3000, height: 3000 })).toEqual({
      width: 1280,
      height: 1280,
    });
    expect(outputSize({ x: 0, y: 0, width: 2250, height: 3000 })).toEqual({
      width: 960,
      height: 1280,
    });
  });

  it('is never made bigger than the crop', () => {
    expect(outputSize({ x: 0, y: 0, width: 400, height: 300 })).toEqual({
      width: 400,
      height: 300,
    });
  });

  it('has an aspect the controller takes, even for a sliver', () => {
    closeTo(cropAspect({ x: 0, y: 0, width: 3000, height: 3000 }), 1);
    expect(cropAspect({ x: 0, y: 0, width: 9000, height: 100 })).toBe(4);
    expect(cropAspect({ x: 0, y: 0, width: 100, height: 9000 })).toBe(0.25);
  });
});

describe('a blank picture', () => {
  it('has the shape asked for', () => {
    const square = blankSize(BlankShape.Square);
    expect(square.width / square.height).toBe(1);
    const portrait = blankSize(BlankShape.Portrait);
    expect(portrait.width / portrait.height).toBe(0.75);
    const landscape = blankSize(BlankShape.Landscape);
    expect(landscape.width / landscape.height).toBeCloseTo(4 / 3, 6);
  });
});

describe('encoding under the size limit', () => {
  const fakeCanvas = (width: number, height: number) =>
    ({
      width,
      height,
      getContext: () => ({ drawImage: () => undefined }),
    }) as unknown as HTMLCanvasElement;

  /** A fake encoder: the file gets smaller with quality and with the number of pixels. */
  const encoder =
    (bytesPerPixelAtFull: number) => (canvas: HTMLCanvasElement, _type: string, quality: number) =>
      Promise.resolve(
        new Blob([
          new Uint8Array(Math.round(canvas.width * canvas.height * bytesPerPixelAtFull * quality)),
        ]),
      );

  it('takes the first quality that fits', async () => {
    const blob = await encodeUnder(fakeCanvas(500, 500), 250_000, encoder(0.5));
    // 500 x 500 x 0.5 = 125000 bytes at full quality, so the first try already fits.
    expect(blob?.size).toBe(107_500);
  });

  it('lowers the quality before it shrinks the picture', async () => {
    const sizes: number[] = [];
    const encode = (canvas: HTMLCanvasElement, type: string, quality: number) => {
      sizes.push(canvas.width);
      return encoder(1)(canvas, type, quality);
    };
    const blob = await encodeUnder(fakeCanvas(500, 500), 200_000, encode, (s) =>
      fakeCanvas(s.width, s.height),
    );
    expect(blob && blob.size <= 200_000).toBe(true);
    expect(new Set(sizes)).toEqual(new Set([500]));
  });

  it('shrinks the picture when no quality is small enough', async () => {
    const widths: number[] = [];
    const encode = (canvas: HTMLCanvasElement, type: string, quality: number) => {
      widths.push(canvas.width);
      return encoder(1)(canvas, type, quality);
    };
    const blob = await encodeUnder(fakeCanvas(1280, 1280), 250_000, encode, (s) =>
      fakeCanvas(s.width, s.height),
    );
    expect(blob && blob.size <= 250_000).toBe(true);
    expect(Math.min(...widths)).toBeLessThan(1280);
  });

  it('gives up with null when the browser cannot encode', async () => {
    const blob = await encodeUnder(fakeCanvas(10, 10), 250_000, () => Promise.resolve(null));
    expect(blob).toBeNull();
  });
});
