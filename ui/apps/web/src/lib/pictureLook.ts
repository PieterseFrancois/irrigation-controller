// SPDX-License-Identifier: MIT
import { useEffect, useState } from 'preact/hooks';
import { LineWeight } from '@irrigation/api';

/**
 * How heavily the zones on the site map are drawn. A plain picture needs a light touch. A busy one,
 * such as a photograph from above, needs a dark tint and a dark edge or the zones get lost in it.
 */
export enum PictureLook {
  Light = 'Light',
  Medium = 'Medium',
  Strong = 'Strong',
}

/** The picture is shrunk to this many pixels square to be looked at. That is plenty, and takes a moment. */
const SAMPLE_PX = 48;
/** Below the first the picture is plain, from the second it is busy. Between them is in the middle. */
const BUSY_FROM = 0.035;
const VERY_BUSY_FROM = 0.07;

/**
 * How busy a picture is, as the average change in brightness from one pixel to the next, from 0 (one
 * flat colour) up to about 0.3 (noise). `pixels` is RGBA, `size` pixels square.
 */
export function busyness(pixels: Uint8ClampedArray, size: number): number {
  const light = (i: number) =>
    (0.2126 * (pixels[i] ?? 0) + 0.7152 * (pixels[i + 1] ?? 0) + 0.0722 * (pixels[i + 2] ?? 0)) /
    255;
  let total = 0;
  let steps = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const here = light((y * size + x) * 4);
      if (x + 1 < size) {
        total += Math.abs(here - light((y * size + x + 1) * 4));
        steps++;
      }
      if (y + 1 < size) {
        total += Math.abs(here - light(((y + 1) * size + x) * 4));
        steps++;
      }
    }
  }
  return steps === 0 ? 0 : total / steps;
}

/** The look to draw with: the one chosen, or what the picture asked for when the choice is Auto. */
export function resolveLook(chosen: LineWeight | undefined, detected: PictureLook): PictureLook {
  switch (chosen) {
    case LineWeight.Light:
      return PictureLook.Light;
    case LineWeight.Medium:
      return PictureLook.Medium;
    case LineWeight.Strong:
      return PictureLook.Strong;
    default:
      return detected;
  }
}

export function lookFor(score: number): PictureLook {
  if (score >= VERY_BUSY_FROM) return PictureLook.Strong;
  if (score >= BUSY_FROM) return PictureLook.Medium;
  return PictureLook.Light;
}

/** The look for a picture that has loaded, or Medium if the browser cannot say. */
export function analyse(image: CanvasImageSource): PictureLook {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE_PX;
    canvas.height = SAMPLE_PX;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return PictureLook.Medium;
    context.drawImage(image, 0, 0, SAMPLE_PX, SAMPLE_PX);
    return lookFor(busyness(context.getImageData(0, 0, SAMPLE_PX, SAMPLE_PX).data, SAMPLE_PX));
  } catch {
    // A picture the browser will not let us read: stay in the middle.
    return PictureLook.Medium;
  }
}

const known = new Map<string, PictureLook>();

/**
 * The look for the picture at an address. It starts in the middle, then settles once the picture has
 * been looked at. The answer is kept for each address, and the address changes when the picture does.
 */
export function usePictureLook(url: string | undefined): PictureLook {
  const [look, setLook] = useState(() => (url ? known.get(url) : undefined) ?? PictureLook.Medium);
  useEffect(() => {
    if (!url) return;
    const remembered = known.get(url);
    if (remembered) {
      setLook(remembered);
      return;
    }
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      const found = analyse(image);
      known.set(url, found);
      if (!cancelled) setLook(found);
    };
    image.src = url;
    return () => {
      cancelled = true;
    };
  }, [url]);
  return look;
}

/** How each look is drawn. The class names are written out in full so Tailwind finds them. */
export const LOOKS: Record<
  PictureLook,
  {
    casing: string;
    fill: string;
    hoverFill: string;
    words: string;
    /** The zone being edited in the map editor: its dark edge, its fill and line, and the ring round its handles. */
    editCasing: string;
    editFill: string;
    handleRing: string;
  }
> = {
  [PictureLook.Light]: {
    casing: 'stroke-ink/30 [stroke-width:3]',
    fill: 'fill-ink/10',
    hoverFill: 'fill-ink/10 group-hover:fill-ink/25',
    words: '[text-shadow:0_0_3px_rgb(0_0_0/0.5)]',
    editCasing: 'stroke-ink/55 [stroke-width:5]',
    editFill: 'fill-recycled/30 stroke-recycled [stroke-width:2]',
    handleRing: 'shadow-[0_0_0_1px_rgb(0_0_0/0.5)]',
  },
  [PictureLook.Medium]: {
    casing: 'stroke-ink/50 [stroke-width:4]',
    fill: 'fill-ink/20',
    hoverFill: 'fill-ink/20 group-hover:fill-ink/35',
    words: '[text-shadow:0_0_3px_rgb(0_0_0/0.7),0_0_6px_rgb(0_0_0/0.35)]',
    editCasing: 'stroke-ink/70 [stroke-width:6]',
    editFill: 'fill-recycled/35 stroke-recycled [stroke-width:2]',
    handleRing: 'shadow-[0_0_0_1.5px_rgb(0_0_0/0.65)]',
  },
  [PictureLook.Strong]: {
    casing: 'stroke-ink/70 [stroke-width:5]',
    fill: 'fill-ink/30',
    hoverFill: 'fill-ink/30 group-hover:fill-ink/45',
    words: '[text-shadow:0_0_3px_rgb(0_0_0/0.85),0_0_8px_rgb(0_0_0/0.55)]',
    editCasing: 'stroke-ink/85 [stroke-width:8]',
    editFill: 'fill-recycled/40 stroke-recycled [stroke-width:3]',
    handleRing: 'shadow-[0_0_0_2px_rgb(0_0_0/0.8)]',
  },
};
