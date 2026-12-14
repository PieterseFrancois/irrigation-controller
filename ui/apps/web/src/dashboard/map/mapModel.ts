// SPDX-License-Identifier: MIT
import { AllowedWater, type MapPoint, type Zone } from '@irrigation/api';

/** Which water a zone may use, drawn as its outline. */
export enum ZoneLine {
  /** Either source. */
  Solid = 'Solid',
  /** One source only. */
  Dashed = 'Dashed',
}

/**
 * Solid for a zone that may use either source, dashed for one that is tied to a single source.
 * With one source there is no choice to show, so every zone is solid.
 */
export function zoneLine(zone: Zone, dualSource: boolean): ZoneLine {
  if (!dualSource) return ZoneLine.Solid;
  return zone.allowedWater === AllowedWater.Either ? ZoneLine.Solid : ZoneLine.Dashed;
}

export type Bounds = { x: number; y: number; width: number; height: number };

/** The smallest box around the points. */
export function boundsOf(points: MapPoint[]): Bounds {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** Where a horizontal line at `y` crosses the shape's edges, left to right. */
function crossings(points: MapPoint[], y: number): number[] {
  const xs: number[] = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    if (!b) return;
    if (a.y <= y !== b.y <= y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
  });
  return xs.sort((p, q) => p - q);
}

function contains(points: MapPoint[], p: MapPoint): boolean {
  return crossings(points, p.y).filter((x) => x < p.x).length % 2 === 1;
}

/**
 * Where a shape's label goes. Normally the centre of its area. An L or U shape can have that
 * centre outside itself, so then the label goes in the middle of the widest stretch of the shape
 * along that same line. A flat shape falls back to the middle of its box.
 */
export function labelPoint(points: MapPoint[]): MapPoint {
  let area = 0;
  let cx = 0;
  let cy = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    if (!b) return;
    const cross = a.x * b.y - b.x * a.y;
    area += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  });
  const box = boundsOf(points);
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  if (Math.abs(area) < 1e-9) return middle;
  const centre = { x: cx / (3 * area), y: cy / (3 * area) };
  if (contains(points, centre)) return centre;

  const xs = crossings(points, centre.y);
  let best: MapPoint | undefined;
  let widest = 0;
  for (let i = 0; i + 1 < xs.length; i += 2) {
    const from = xs[i] ?? 0;
    const to = xs[i + 1] ?? 0;
    if (to - from > widest) {
      widest = to - from;
      best = { x: (from + to) / 2, y: centre.y };
    }
  }
  return best ?? middle;
}

/** How much of its label a shape has room for. */
export enum LabelDetail {
  /** Number, name and the time left or source. */
  Full = 'Full',
  /** Just the number. */
  Number = 'Number',
  /** Too small for text. The shape still has its accessible name. */
  None = 'None',
}

const FULL_MIN = { width: 64, height: 44 };
const NUMBER_MIN = { width: 26, height: 22 };

/** Decide from the shape's size on screen, in px. */
export function labelDetail(box: Bounds, mapWidthPx: number, mapHeightPx: number): LabelDetail {
  const width = box.width * mapWidthPx;
  const height = box.height * mapHeightPx;
  if (width >= FULL_MIN.width && height >= FULL_MIN.height) return LabelDetail.Full;
  if (width >= NUMBER_MIN.width && height >= NUMBER_MIN.height) return LabelDetail.Number;
  return LabelDetail.None;
}

/**
 * The area that answers a tap: the shape's box, grown to at least `minPx` each way around the
 * label point so a small zone is still easy to hit. In fractions of the map.
 */
export function hitBox(
  box: Bounds,
  centre: MapPoint,
  mapWidthPx: number,
  mapHeightPx: number,
  minPx = 44,
): Bounds {
  const width = Math.max(box.width, minPx / mapWidthPx);
  const height = Math.max(box.height, minPx / mapHeightPx);
  const left = Math.min(Math.max(centre.x - width / 2, 0), 1 - width);
  const top = Math.min(Math.max(centre.y - height / 2, 0), 1 - height);
  return { x: left, y: top, width, height };
}

/** An SVG path through the points, in the map's own units (the map is `width` by `height`). */
export function polygonPath(points: MapPoint[], width: number, height: number): string {
  const round = (n: number) => Math.round(n * 100) / 100;
  return (
    points
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${round(p.x * width)} ${round(p.y * height)}`)
      .join(' ') + ' Z'
  );
}

/** The biggest box with the picture's shape that fits inside the space, both in px. */
export function fitInside(
  spaceWidth: number,
  spaceHeight: number,
  aspect: number,
): { width: number; height: number } {
  if (spaceWidth <= 0 || spaceHeight <= 0 || aspect <= 0) return { width: 0, height: 0 };
  const width = Math.min(spaceWidth, spaceHeight * aspect);
  return { width, height: width / aspect };
}
