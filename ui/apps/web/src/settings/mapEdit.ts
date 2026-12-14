// SPDX-License-Identifier: MIT
import {
  MAP_LIMITS,
  MapShape,
  type MapLayout,
  type MapPoint,
  type MapZone,
  type Zone,
} from '@irrigation/api';

/**
 * The geometry of the map editor, as plain functions. Points are fractions of the picture. The
 * picture is `aspect` times wider than it is tall, so a turn or a "square" box is worked out in
 * screen space (x times aspect) and turned back into fractions. Nothing here changes its input.
 */

/** How much of the picture's height a new box takes, and the smallest a box may be made. */
export const NEW_BOX_SIZE = 0.14;
export const MIN_BOX_SIZE = 0.04;
/** Turning snaps to this many degrees. */
export const TURN_STEP_DEG = 15;

export type BoxHandle =
  'TopLeft' | 'Top' | 'TopRight' | 'Right' | 'BottomRight' | 'Bottom' | 'BottomLeft' | 'Left';

/** Which way each handle pulls, as -1, 0 or 1 along the box's own width and height. */
const PULL: Record<BoxHandle, readonly [number, number]> = {
  TopLeft: [-1, -1],
  Top: [0, -1],
  TopRight: [1, -1],
  Right: [1, 0],
  BottomRight: [1, 1],
  Bottom: [0, 1],
  BottomLeft: [-1, 1],
  Left: [-1, 0],
};

export const BOX_HANDLES = Object.keys(PULL) as BoxHandle[];

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const clamp01 = (n: number) => clamp(n, 0, 1);

/** A box in screen space: its centre, size and the angle its top edge is turned by. */
type Frame = { cx: number; cy: number; width: number; height: number; angle: number };

const toScreen = (p: MapPoint, aspect: number): MapPoint => ({ x: p.x * aspect, y: p.y });
const fromScreen = (p: MapPoint, aspect: number): MapPoint => ({ x: p.x / aspect, y: p.y });

function frameOf(points: MapPoint[], aspect: number): Frame {
  const [a, b, c, d] = points.map((p) => toScreen(p, aspect));
  if (!a || !b || !c || !d) return { cx: 0, cy: 0, width: 0, height: 0, angle: 0 };
  return {
    // The middle of a rectangle is halfway along the diagonal from its first corner to its third.
    cx: (a.x + c.x) / 2,
    cy: (a.y + c.y) / 2,
    width: Math.hypot(b.x - a.x, b.y - a.y),
    height: Math.hypot(d.x - a.x, d.y - a.y),
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

function pointsOf(frame: Frame, aspect: number): MapPoint[] {
  const cos = Math.cos(frame.angle);
  const sin = Math.sin(frame.angle);
  const hw = frame.width / 2;
  const hh = frame.height / 2;
  return (
    [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ] as const
  ).map(([x, y]) =>
    fromScreen({ x: frame.cx + x * cos - y * sin, y: frame.cy + x * sin + y * cos }, aspect),
  );
}

const INSIDE_SLACK = 1e-9;

function isInside(points: MapPoint[]): boolean {
  return points.every(
    (p) =>
      p.x >= -INSIDE_SLACK &&
      p.x <= 1 + INSIDE_SLACK &&
      p.y >= -INSIDE_SLACK &&
      p.y <= 1 + INSIDE_SLACK,
  );
}

/** Slide a shape back onto the picture if it hangs off an edge. Undefined if it is too big to fit. */
function slideInside(points: MapPoint[]): MapPoint[] | undefined {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  if (right - left > 1 + INSIDE_SLACK || bottom - top > 1 + INSIDE_SLACK) return undefined;
  const dx = left < 0 ? -left : right > 1 ? 1 - right : 0;
  const dy = top < 0 ? -top : bottom > 1 ? 1 - bottom : 0;
  return points.map((p) => ({ x: clamp01(p.x + dx), y: clamp01(p.y + dy) }));
}

const withPoints = (zone: MapZone, points: MapPoint[]): MapZone => ({ ...zone, points });

/** A new zone, a box of a sensible size with its middle where the user tapped or dropped it. */
export function newBox(zoneId: number, at: MapPoint, aspect: number): MapZone {
  const height = NEW_BOX_SIZE;
  const width = NEW_BOX_SIZE / aspect;
  const left = clamp(at.x - width / 2, 0, 1 - width);
  const top = clamp(at.y - height / 2, 0, 1 - height);
  return {
    zoneId,
    shape: MapShape.Box,
    points: [
      { x: left, y: top },
      { x: left + width, y: top },
      { x: left + width, y: top + height },
      { x: left, y: top + height },
    ],
  };
}

/** Move a whole zone. It stops at the edge of the picture and does not squash. */
export function moveZone(zone: MapZone, dx: number, dy: number): MapZone {
  const moved = slideInside(zone.points.map((p) => ({ x: p.x + dx, y: p.y + dy })));
  return moved ? withPoints(zone, moved) : zone;
}

/** The angle a box is turned by, in degrees from level, clockwise, between -180 and 180. */
export function boxAngle(zone: MapZone, aspect: number): number {
  return Math.round((frameOf(zone.points, aspect).angle * 180) / Math.PI);
}

/** Round an angle to the nearest step (15 degrees by default). */
export function snapAngle(deg: number, step = TURN_STEP_DEG): number {
  const snapped = Math.round(deg / step) * step;
  return snapped > 180 ? snapped - 360 : snapped <= -180 ? snapped + 360 : snapped;
}

/** Turn a box so its top edge is at `deg`, about its middle. Unchanged if it would not fit. */
export function turnBoxTo(zone: MapZone, deg: number, aspect: number): MapZone {
  if (zone.shape !== MapShape.Box) return zone;
  const frame = frameOf(zone.points, aspect);
  const turned = pointsOf({ ...frame, angle: (deg * Math.PI) / 180 }, aspect);
  const fitted = isInside(turned) ? turned : slideInside(turned);
  return fitted ? withPoints(zone, fitted) : zone;
}

/** Turn a box by a number of degrees from where it is now. */
export function turnBoxBy(zone: MapZone, deg: number, aspect: number): MapZone {
  return turnBoxTo(zone, snapAngle(boxAngle(zone, aspect) + deg), aspect);
}

/** The angle from a box's middle to a pointer, for dragging the round turn handle (0 is straight up). */
export function angleToPointer(zone: MapZone, pointer: MapPoint, aspect: number): number {
  const frame = frameOf(zone.points, aspect);
  const p = toScreen(pointer, aspect);
  return (Math.atan2(p.y - frame.cy, p.x - frame.cx) * 180) / Math.PI + 90;
}

/**
 * Drag one of a box's handles to a point. The side or corner opposite stays where it is, and the
 * box keeps its turn. A box is never made smaller than the minimum, and a drag that would push it
 * off the picture is ignored.
 */
export function resizeBox(zone: MapZone, handle: BoxHandle, to: MapPoint, aspect: number): MapZone {
  if (zone.shape !== MapShape.Box || zone.points.length !== 4) return zone;
  const frame = frameOf(zone.points, aspect);
  const [pullX, pullY] = PULL[handle];
  const target = toScreen({ x: clamp01(to.x), y: clamp01(to.y) }, aspect);
  const cos = Math.cos(frame.angle);
  const sin = Math.sin(frame.angle);
  // Where the pointer is along the box's own width and height, measured from its middle.
  const localX = (target.x - frame.cx) * cos + (target.y - frame.cy) * sin;
  const localY = -(target.x - frame.cx) * sin + (target.y - frame.cy) * cos;
  const minW = MIN_BOX_SIZE;
  const minH = MIN_BOX_SIZE;
  let left = -frame.width / 2;
  let right = frame.width / 2;
  let top = -frame.height / 2;
  let bottom = frame.height / 2;
  if (pullX === 1) right = Math.max(localX, left + minW);
  if (pullX === -1) left = Math.min(localX, right - minW);
  if (pullY === 1) bottom = Math.max(localY, top + minH);
  if (pullY === -1) top = Math.min(localY, bottom - minH);
  const midX = (left + right) / 2;
  const midY = (top + bottom) / 2;
  const next: Frame = {
    cx: frame.cx + midX * cos - midY * sin,
    cy: frame.cy + midX * sin + midY * cos,
    width: right - left,
    height: bottom - top,
    angle: frame.angle,
  };
  const points = pointsOf(next, aspect);
  return isInside(points) ? withPoints(zone, points) : zone;
}

/** Where a box's handle sits, for drawing it. */
export function handlePoint(zone: MapZone, handle: BoxHandle, aspect: number): MapPoint {
  const frame = frameOf(zone.points, aspect);
  const [pullX, pullY] = PULL[handle];
  const x = (pullX * frame.width) / 2;
  const y = (pullY * frame.height) / 2;
  const cos = Math.cos(frame.angle);
  const sin = Math.sin(frame.angle);
  return fromScreen({ x: frame.cx + x * cos - y * sin, y: frame.cy + x * sin + y * cos }, aspect);
}

/** Where the round turn handle sits: above the box's top edge, along the box's own up. */
export function turnHandlePoint(zone: MapZone, aspect: number, gap: number): MapPoint {
  const frame = frameOf(zone.points, aspect);
  const y = -frame.height / 2 - gap;
  const cos = Math.cos(frame.angle);
  const sin = Math.sin(frame.angle);
  return fromScreen({ x: frame.cx - y * sin, y: frame.cy + y * cos }, aspect);
}

/** A box becomes an outline with the same four corners. */
export function toOutline(zone: MapZone): MapZone {
  return { ...zone, shape: MapShape.Outline };
}

/** An outline becomes the level box around it. */
export function toBox(zone: MapZone): MapZone {
  if (zone.shape === MapShape.Box) return zone;
  const xs = zone.points.map((p) => p.x);
  const ys = zone.points.map((p) => p.y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  return {
    ...zone,
    shape: MapShape.Box,
    points: [
      { x: left, y: top },
      { x: right, y: top },
      { x: right, y: bottom },
      { x: left, y: bottom },
    ],
  };
}

/** Drag one corner of an outline. It stays on the picture. */
export function moveCorner(zone: MapZone, index: number, to: MapPoint): MapZone {
  if (zone.shape !== MapShape.Outline || index < 0 || index >= zone.points.length) return zone;
  return withPoints(
    zone,
    zone.points.map((p, i) => (i === index ? { x: clamp01(to.x), y: clamp01(to.y) } : p)),
  );
}

/** Whether another corner can be added or one taken away. */
export const canAddCorner = (zone: MapZone) =>
  zone.shape === MapShape.Outline && zone.points.length < MAP_LIMITS.maxPoints;
export const canRemoveCorner = (zone: MapZone) =>
  zone.shape === MapShape.Outline && zone.points.length > MAP_LIMITS.minPoints;

/**
 * The point on the zone's edges nearest to `p`, and the corner the edge starts at. It is judged on
 * the screen (x times aspect), and kept a little away from the ends so a new corner never lands on
 * top of an old one.
 */
export function nearestOnEdges(
  zone: MapZone,
  p: MapPoint,
  aspect: number,
): { after: number; point: MapPoint } | undefined {
  let best: { after: number; point: MapPoint } | undefined;
  let nearest = Infinity;
  zone.points.forEach((a, i) => {
    const b = zone.points[(i + 1) % zone.points.length];
    if (!b) return;
    const ax = a.x * aspect;
    const bx = b.x * aspect;
    const dx = bx - ax;
    const dy = b.y - a.y;
    const length2 = dx * dx + dy * dy;
    if (length2 === 0) return;
    const t = clamp(((p.x * aspect - ax) * dx + (p.y - a.y) * dy) / length2, 0.1, 0.9);
    const x = ax + t * dx;
    const y = a.y + t * dy;
    const distance = Math.hypot(p.x * aspect - x, p.y - y);
    if (distance < nearest) {
      nearest = distance;
      best = { after: i, point: { x: x / aspect, y } };
    }
  });
  return best;
}

export function removeCorner(zone: MapZone, index: number): MapZone {
  if (!canRemoveCorner(zone) || index < 0 || index >= zone.points.length) return zone;
  return withPoints(
    zone,
    zone.points.filter((_, i) => i !== index),
  );
}

/** A pointer position as a fraction of the picture, kept on the picture. */
export function pointerToFraction(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): MapPoint {
  return {
    x: clamp01((clientX - rect.left) / rect.width),
    y: clamp01((clientY - rect.top) / rect.height),
  };
}

// ---- The layout as a whole ----

/** Put a zone on the map, or replace it if it is already there. */
export function placeZone(layout: MapLayout, zone: MapZone): MapLayout {
  const others = layout.zones.filter((z) => z.zoneId !== zone.zoneId);
  return { ...layout, zones: [...others, zone] };
}

export function unplaceZone(layout: MapLayout, zoneId: number): MapLayout {
  return { ...layout, zones: layout.zones.filter((z) => z.zoneId !== zoneId) };
}

/** Zones that exist but have no place on the map yet, in zone order. */
export function unplacedZones(zones: Zone[], layout: MapLayout): Zone[] {
  const placed = new Set(layout.zones.map((z) => z.zoneId));
  return zones.filter((z) => !placed.has(z.id)).sort((a, b) => a.output - b.output);
}

/** How many of the existing zones are on the map. Entries for zones that are gone do not count. */
export function placedCount(zones: Zone[], layout: MapLayout): number {
  const existing = new Set(zones.map((z) => z.id));
  return layout.zones.filter((z) => existing.has(z.zoneId)).length;
}

/** The layout without entries for zones that no longer exist. */
export function withoutRemovedZones(zones: Zone[], layout: MapLayout): MapLayout {
  const existing = new Set(zones.map((z) => z.id));
  return { ...layout, zones: layout.zones.filter((z) => existing.has(z.zoneId)) };
}

export const sameLayout = (a: MapLayout, b: MapLayout) => JSON.stringify(a) === JSON.stringify(b);

/** Add a corner on the edge that starts at corner `after`, halfway along unless `at` is given. Returns the new corner's number. */
export function insertCorner(
  zone: MapZone,
  after: number,
  at?: MapPoint,
): { zone: MapZone; index: number } {
  const a = zone.points[after];
  const b = zone.points[(after + 1) % zone.points.length];
  if (!canAddCorner(zone) || !a || !b) return { zone, index: -1 };
  const points = zone.points.slice();
  points.splice(after + 1, 0, at ?? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  return { zone: withPoints(zone, points), index: after + 1 };
}

/** The middle of the edge that starts at corner `after`, for the small dot that adds a corner. */
export function edgeMiddle(zone: MapZone, after: number): MapPoint | undefined {
  const a = zone.points[after];
  const b = zone.points[(after + 1) % zone.points.length];
  return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : undefined;
}

// ---- Turning an outline ----

/** The middle of the box around the points. An outline turns about this. */
export function outlineCentre(points: MapPoint[]): MapPoint {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

/** Turn points clockwise by `deg` about a centre, on the screen (x times aspect). */
export function rotatePoints(
  points: MapPoint[],
  deg: number,
  aspect: number,
  centre: MapPoint,
): MapPoint[] {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const c = toScreen(centre, aspect);
  return points.map((p) => {
    const s = toScreen(p, aspect);
    const dx = s.x - c.x;
    const dy = s.y - c.y;
    return fromScreen({ x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos }, aspect);
  });
}

/**
 * An outline as it was when turning began, turned by `delta` degrees. It is always worked out from
 * that starting shape, so turning there and back leaves it exactly as it was. Slid back onto the
 * picture if it hangs off an edge, and unchanged if it would not fit.
 */
export function turnOutlineTo(
  zone: MapZone,
  base: MapZone,
  delta: number,
  aspect: number,
): MapZone {
  if (zone.shape !== MapShape.Outline) return zone;
  const turned = rotatePoints(base.points, delta, aspect, outlineCentre(base.points));
  const fitted = isInside(turned) ? turned : slideInside(turned);
  return fitted ? withPoints(zone, fitted) : zone;
}

/** The angle from a centre to a pointer, in degrees, with straight up as zero. */
export function angleAround(centre: MapPoint, pointer: MapPoint, aspect: number): number {
  const c = toScreen(centre, aspect);
  const p = toScreen(pointer, aspect);
  return (Math.atan2(p.y - c.y, p.x - c.x) * 180) / Math.PI + 90;
}

/** Where the round turn handle of an outline sits: out from its middle, at the angle it is turned to. */
export function outlineTurnHandle(
  base: MapZone,
  delta: number,
  aspect: number,
  gap: number,
): MapPoint {
  const ys = base.points.map((p) => p.y);
  const radius = (Math.max(...ys) - Math.min(...ys)) / 2 + gap;
  const centre = toScreen(outlineCentre(base.points), aspect);
  const rad = (delta * Math.PI) / 180;
  return fromScreen(
    { x: centre.x + radius * Math.sin(rad), y: centre.y - radius * Math.cos(rad) },
    aspect,
  );
}
