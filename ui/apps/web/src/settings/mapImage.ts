// SPDX-License-Identifier: MIT
import { MAP_LIMITS } from '@irrigation/api';

/**
 * Getting a picture ready for the controller: the crop maths, the size and the encoding. The
 * controller keeps a small picture (about 250 KB), so the browser crops, shrinks and re-encodes it
 * before it is sent. The maths is plain functions. Only the canvas steps need a browser.
 */

export enum CropShape {
  Square = 'Square',
  Portrait = 'Portrait',
  Free = 'Free',
}

export enum BlankShape {
  Square = 'Square',
  Portrait = 'Portrait',
  Landscape = 'Landscape',
}

/** A rectangle in the picture's own pixels. */
export type Rect = { x: number; y: number; width: number; height: number };
export type Size = { width: number; height: number };

export type CropCorner = 'TopLeft' | 'TopRight' | 'BottomRight' | 'BottomLeft';

/** Width divided by height for the shapes that have one. Free has none. */
const RATIO: Record<CropShape, number | undefined> = {
  [CropShape.Square]: 1,
  [CropShape.Portrait]: 3 / 4,
  [CropShape.Free]: undefined,
};

/** Width divided by height for a crop shape, or undefined for Free. */
export const shapeRatio = (shape: CropShape): number | undefined => RATIO[shape];

/** The longest side of the picture sent to the controller, and the most it should weigh. */
export const MAX_SIDE_PX = 1280;
export const MAX_PICTURE_BYTES = 250_000;
/** A phone photo is a few megabytes. Anything much larger is refused before it is opened. */
export const MAX_SOURCE_BYTES = 40_000_000;
/** How big the picture is drawn while the crop is chosen. */
const PREVIEW_SIDE_PX = 1000;
/** The smallest crop, as a fraction of the shorter side of the picture. */
const MIN_CROP = 0.1;

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** Whether this is a picture the app takes: PNG or JPG (also written JPEG). */
export function isAcceptedPicture(file: { type: string; name?: string }): boolean {
  if (file.type) return file.type === 'image/png' || file.type === 'image/jpeg';
  return /\.(png|jpe?g)$/i.test(file.name ?? '');
}

/** The picture's size after it has been turned by `rotation` (0, 90, 180 or 270 degrees). */
export function rotatedSize(size: Size, rotation: number): Size {
  return rotation % 180 === 0 ? size : { width: size.height, height: size.width };
}

/** The next quarter turn, left (-90) or right (90). Always 0, 90, 180 or 270. */
export function turnQuarter(rotation: number, delta: 90 | -90): number {
  return (rotation + delta + 360) % 360;
}

/** The biggest crop of this shape that fits the picture, in the middle of it. */
export function initialCrop(size: Size, shape: CropShape): Rect {
  const ratio = RATIO[shape];
  if (ratio === undefined) return { x: 0, y: 0, width: size.width, height: size.height };
  const width = Math.min(size.width, size.height * ratio);
  const height = width / ratio;
  return { x: (size.width - width) / 2, y: (size.height - height) / 2, width, height };
}

/** Change shape. The new crop is the biggest of that shape around the same middle. */
export function reshapeCrop(crop: Rect, size: Size, shape: CropShape): Rect {
  const ratio = RATIO[shape];
  if (ratio === undefined) return crop;
  const cx = crop.x + crop.width / 2;
  const cy = crop.y + crop.height / 2;
  // Keep about the same area, but no bigger than fits the picture.
  const area = crop.width * crop.height;
  let width = Math.sqrt(area * ratio);
  let height = width / ratio;
  if (width > size.width) {
    width = size.width;
    height = width / ratio;
  }
  if (height > size.height) {
    height = size.height;
    width = height * ratio;
  }
  return fitInside({ x: cx - width / 2, y: cy - height / 2, width, height }, size);
}

function fitInside(crop: Rect, size: Size): Rect {
  return {
    ...crop,
    x: clamp(crop.x, 0, size.width - crop.width),
    y: clamp(crop.y, 0, size.height - crop.height),
  };
}

/** Slide the whole crop. It stops at the edges. */
export function moveCrop(crop: Rect, dx: number, dy: number, size: Size): Rect {
  return fitInside({ ...crop, x: crop.x + dx, y: crop.y + dy }, size);
}

/**
 * Drag one corner of the crop to a point. The opposite corner stays where it is. A Square or
 * Portrait crop keeps its shape and follows whichever way the pointer moved most. Free goes
 * anywhere on the picture. A crop never gets smaller than a tenth of the picture's shorter side.
 */
export function dragCropCorner(
  crop: Rect,
  corner: CropCorner,
  to: { x: number; y: number },
  size: Size,
  shape: CropShape,
): Rect {
  const left = corner === 'TopLeft' || corner === 'BottomLeft';
  const top = corner === 'TopLeft' || corner === 'TopRight';
  // The corner that stays put.
  const anchorX = left ? crop.x + crop.width : crop.x;
  const anchorY = top ? crop.y + crop.height : crop.y;
  const minSide = Math.min(size.width, size.height) * MIN_CROP;
  const px = clamp(to.x, 0, size.width);
  const py = clamp(to.y, 0, size.height);
  let width = Math.max(minSide, Math.abs(px - anchorX));
  let height = Math.max(minSide, Math.abs(py - anchorY));
  // Room between the anchor and the edge of the picture in the direction of the drag.
  const roomX = left ? anchorX : size.width - anchorX;
  const roomY = top ? anchorY : size.height - anchorY;
  const ratio = RATIO[shape];
  if (ratio !== undefined) {
    // Follow the bigger of the two moves, then make the other side match.
    if (width / ratio >= height) height = width / ratio;
    else width = height * ratio;
    const scale = Math.min(1, roomX / width, roomY / height);
    width *= scale;
    height *= scale;
  } else {
    width = Math.min(width, roomX);
    height = Math.min(height, roomY);
  }
  return {
    x: left ? anchorX - width : anchorX,
    y: top ? anchorY - height : anchorY,
    width,
    height,
  };
}

/** The crop's width divided by its height, kept in the range the controller takes. */
export function cropAspect(crop: Rect): number {
  return clamp(crop.width / crop.height, MAP_LIMITS.minAspect, MAP_LIMITS.maxAspect);
}

/** The size of the picture sent: the crop, shrunk so its longest side is at most `maxSide`. */
export function outputSize(crop: Rect, maxSide = MAX_SIDE_PX): Size {
  const scale = Math.min(1, maxSide / Math.max(crop.width, crop.height));
  return {
    width: Math.max(1, Math.round(crop.width * scale)),
    height: Math.max(1, Math.round(crop.height * scale)),
  };
}

/** The size and aspect of a blank picture. */
export function blankSize(shape: BlankShape): Size {
  switch (shape) {
    case BlankShape.Square:
      return { width: 800, height: 800 };
    case BlankShape.Portrait:
      return { width: 600, height: 800 };
    case BlankShape.Landscape:
      return { width: 800, height: 600 };
  }
}

/** The plain colour a blank picture is filled with: a dark green that the zone outlines stand out on. */
export const BLANK_FILL = '#2f5a3b';

// ---- Canvas steps (need a browser) ----

type Encode = (canvas: HTMLCanvasElement, type: string, quality: number) => Promise<Blob | null>;

const toBlob: Encode = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Encode a canvas as a JPEG under `maxBytes`: lower the quality in steps, and if that is not
 * enough, shrink the picture and try again. Resolves with null if the browser cannot encode.
 */
export async function encodeUnder(
  canvas: HTMLCanvasElement,
  maxBytes = MAX_PICTURE_BYTES,
  encode: Encode = toBlob,
  makeCanvas: (size: Size) => HTMLCanvasElement = defaultCanvas,
): Promise<Blob | null> {
  let current = canvas;
  for (let shrink = 0; shrink < 6; shrink++) {
    for (const quality of [0.86, 0.72, 0.58, 0.44]) {
      const blob = await encode(current, 'image/jpeg', quality);
      if (!blob) return null;
      if (blob.size <= maxBytes) return blob;
    }
    // Still too big: draw it again at four fifths of the size.
    const smaller = makeCanvas({
      width: Math.max(1, Math.round(current.width * 0.8)),
      height: Math.max(1, Math.round(current.height * 0.8)),
    });
    smaller.getContext('2d')?.drawImage(current, 0, 0, smaller.width, smaller.height);
    current = smaller;
  }
  return encode(current, 'image/jpeg', 0.44);
}

function defaultCanvas(size: Size): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  return canvas;
}

/** Open a picture file. Rejects if the browser cannot read it. */
export async function loadPicture(file: Blob): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

/** Draw the picture, turned, small enough to show on screen while the crop is chosen. */
export function drawPreview(
  canvas: HTMLCanvasElement,
  picture: ImageBitmap,
  rotation: number,
): void {
  const turned = rotatedSize({ width: picture.width, height: picture.height }, rotation);
  const scale = Math.min(1, PREVIEW_SIDE_PX / Math.max(turned.width, turned.height));
  canvas.width = Math.max(1, Math.round(turned.width * scale));
  canvas.height = Math.max(1, Math.round(turned.height * scale));
  const context = canvas.getContext('2d');
  if (!context) return;
  context.save();
  context.scale(scale, scale);
  context.translate(turned.width / 2, turned.height / 2);
  context.rotate((rotation * Math.PI) / 180);
  context.drawImage(picture, -picture.width / 2, -picture.height / 2);
  context.restore();
}

/** Cut the crop out of the picture, after turning it, and make it ready to send. */
export async function renderCrop(
  picture: ImageBitmap,
  rotation: number,
  crop: Rect,
): Promise<{ blob: Blob; aspect: number } | null> {
  const turned = rotatedSize({ width: picture.width, height: picture.height }, rotation);
  const out = outputSize(crop);
  const canvas = defaultCanvas(out);
  const context = canvas.getContext('2d');
  if (!context) return null;
  // Draw the turned picture so that the crop fills the canvas.
  const scale = out.width / crop.width;
  context.save();
  context.scale(scale, scale);
  context.translate(-crop.x, -crop.y);
  context.translate(turned.width / 2, turned.height / 2);
  context.rotate((rotation * Math.PI) / 180);
  context.drawImage(picture, -picture.width / 2, -picture.height / 2);
  context.restore();
  const blob = await encodeUnder(canvas);
  return blob ? { blob, aspect: cropAspect(crop) } : null;
}

/** A plain picture for drawing zones on when there is no photo. */
export async function renderBlank(
  shape: BlankShape,
): Promise<{ blob: Blob; aspect: number } | null> {
  const size = blankSize(shape);
  const canvas = defaultCanvas(size);
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.fillStyle = BLANK_FILL;
  context.fillRect(0, 0, size.width, size.height);
  // A flat colour packs into a few kilobytes as a PNG.
  const blob = await toBlob(canvas, 'image/png', 1);
  return blob ? { blob, aspect: size.width / size.height } : null;
}
