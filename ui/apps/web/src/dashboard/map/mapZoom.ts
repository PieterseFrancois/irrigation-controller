// SPDX-License-Identifier: MIT

/** Fit is 1: the whole picture is visible. Higher zooms in. */
export const MIN_SCALE = 1;
export const MAX_SCALE = 4;

/** `x` and `y` are where the picture's top left corner sits inside the map box, in px. */
export type MapView = { scale: number; x: number; y: number };

/** The room the picture has, and the size it has when it just fits, both in px. */
export type Frame = {
  spaceWidth: number;
  spaceHeight: number;
  fitWidth: number;
  fitHeight: number;
};

export const FIT: MapView = { scale: 1, x: 0, y: 0 };

export function isFit(view: MapView): boolean {
  return view.scale <= MIN_SCALE + 1e-6;
}

/** One axis: centred while the picture is smaller than the box, otherwise never leaving a gap. */
function clampAxis(offset: number, picture: number, space: number): number {
  if (picture <= space) return (space - picture) / 2;
  return Math.min(0, Math.max(space - picture, offset));
}

/**
 * Keep a view legal: the zoom within its limits, and the picture never dragged away from the box.
 * When it fits, it is centred with its empty margins. Once it is bigger than the box in a
 * direction, it fills the box there, so no margin shows.
 */
export function clampView(view: MapView, frame: Frame): MapView {
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, view.scale));
  return {
    scale,
    x: clampAxis(view.x, frame.fitWidth * scale, frame.spaceWidth),
    y: clampAxis(view.y, frame.fitHeight * scale, frame.spaceHeight),
  };
}

/** Zoom by `factor`, keeping the spot at (`px`, `py`) in the box under the finger or pointer. */
export function zoomAbout(
  view: MapView,
  frame: Frame,
  factor: number,
  px: number,
  py: number,
): MapView {
  const current = clampView(view, frame);
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, current.scale * factor));
  const ratio = scale / current.scale;
  return clampView(
    { scale, x: px - (px - current.x) * ratio, y: py - (py - current.y) * ratio },
    frame,
  );
}

/** Drag the picture by (`dx`, `dy`) px. */
export function panBy(view: MapView, frame: Frame, dx: number, dy: number): MapView {
  const current = clampView(view, frame);
  return clampView({ ...current, x: current.x + dx, y: current.y + dy }, frame);
}

/** Move the view the least it takes to bring a spot (in px of the box) into sight, with a margin. */
export function reveal(view: MapView, frame: Frame, px: number, py: number, margin = 24): MapView {
  const current = clampView(view, frame);
  const shift = (at: number, space: number) =>
    at < margin ? margin - at : at > space - margin ? space - margin - at : 0;
  return panBy(current, frame, shift(px, frame.spaceWidth), shift(py, frame.spaceHeight));
}

/** What a key does to the map. Panning is by direction, so the caller chooses the distance. */
export type KeyAction =
  | { type: 'zoom'; factor: number }
  | { type: 'pan'; x: -1 | 0 | 1; y: -1 | 0 | 1 }
  | { type: 'fit' };

/** How much one key press zooms by. */
export const KEY_ZOOM = 1.5;

/**
 * The keys for the map: plus and minus zoom, 0 fits the whole picture, and the arrows move the view.
 * Keys with Ctrl, Alt or the Command key are left to the browser, which uses them to zoom the page.
 */
export function keyAction(
  key: string,
  modifiers: { ctrl?: boolean; alt?: boolean; meta?: boolean } = {},
): KeyAction | undefined {
  if (modifiers.ctrl || modifiers.alt || modifiers.meta) return undefined;
  switch (key) {
    case '+':
    case '=':
      return { type: 'zoom', factor: KEY_ZOOM };
    case '-':
    case '_':
      return { type: 'zoom', factor: 1 / KEY_ZOOM };
    case '0':
      return { type: 'fit' };
    case 'ArrowLeft':
      return { type: 'pan', x: -1, y: 0 };
    case 'ArrowRight':
      return { type: 'pan', x: 1, y: 0 };
    case 'ArrowUp':
      return { type: 'pan', x: 0, y: -1 };
    case 'ArrowDown':
      return { type: 'pan', x: 0, y: 1 };
    default:
      return undefined;
  }
}
