// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { AllowedWater, MapShape, type MapLayout, type MapZone, type Zone } from '@irrigation/api';
import {
  MIN_BOX_SIZE,
  NEW_BOX_SIZE,
  nearestOnEdges,
  outlineCentre,
  outlineTurnHandle,
  rotatePoints,
  turnOutlineTo,
  angleToPointer,
  boxAngle,
  canAddCorner,
  canRemoveCorner,
  edgeMiddle,
  handlePoint,
  insertCorner,
  moveCorner,
  moveZone,
  newBox,
  placeZone,
  placedCount,
  pointerToFraction,
  removeCorner,
  resizeBox,
  sameLayout,
  snapAngle,
  toBox,
  toOutline,
  turnBoxBy,
  turnBoxTo,
  unplaceZone,
  unplacedZones,
  withoutRemovedZones,
} from './mapEdit';

const box = (x: number, y: number, w: number, h: number): MapZone => ({
  zoneId: 1,
  shape: MapShape.Box,
  points: [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ],
});

const triangle = (): MapZone => ({
  zoneId: 2,
  shape: MapShape.Outline,
  points: [
    { x: 0.2, y: 0.2 },
    { x: 0.6, y: 0.2 },
    { x: 0.4, y: 0.6 },
  ],
});

const zone = (id: number, output: number): Zone => ({
  id,
  output,
  name: `Zone ${output}`,
  allowedWater: AllowedWater.Either,
  rev: 1,
});

const closeTo = (actual: number, expected: number) => expect(actual).toBeCloseTo(expected, 6);

describe('a new box', () => {
  it('is centred where it was dropped and has the same width and height on the screen', () => {
    const b = newBox(3, { x: 0.5, y: 0.5 }, 2);
    expect(b.zoneId).toBe(3);
    expect(b.shape).toBe(MapShape.Box);
    expect(b.points).toHaveLength(4);
    closeTo((b.points[0]!.x + b.points[2]!.x) / 2, 0.5);
    closeTo((b.points[0]!.y + b.points[2]!.y) / 2, 0.5);
    // On a picture twice as wide as it is tall, the same on-screen width is half the fraction.
    closeTo((b.points[1]!.x - b.points[0]!.x) * 2, NEW_BOX_SIZE);
    closeTo(b.points[2]!.y - b.points[0]!.y, NEW_BOX_SIZE);
  });

  it('is pulled back onto the picture when it is dropped at a corner', () => {
    const b = newBox(3, { x: 0, y: 1 }, 1);
    for (const p of b.points) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(1);
    }
    closeTo(b.points[0]!.x, 0);
    closeTo(b.points[2]!.y, 1);
  });
});

describe('moving a zone', () => {
  it('moves every point by the same amount', () => {
    const moved = moveZone(box(0.2, 0.2, 0.2, 0.2), 0.1, -0.05);
    closeTo(moved.points[0]!.x, 0.3);
    closeTo(moved.points[0]!.y, 0.15);
    closeTo(moved.points[2]!.x, 0.5);
  });

  it('stops at the edge of the picture without squashing', () => {
    const moved = moveZone(box(0.7, 0.7, 0.2, 0.2), 0.5, 0.5);
    closeTo(moved.points[2]!.x, 1);
    closeTo(moved.points[2]!.y, 1);
    closeTo(moved.points[1]!.x - moved.points[0]!.x, 0.2);
  });
});

describe('resizing a box', () => {
  it('pulls one side and leaves the opposite side where it was', () => {
    const resized = resizeBox(box(0.2, 0.2, 0.2, 0.2), 'Right', { x: 0.7, y: 0.3 }, 1);
    closeTo(resized.points[0]!.x, 0.2);
    closeTo(resized.points[1]!.x, 0.7);
    closeTo(resized.points[2]!.y, 0.4);
  });

  it('pulls a corner and leaves the opposite corner where it was', () => {
    const resized = resizeBox(box(0.2, 0.2, 0.2, 0.2), 'TopLeft', { x: 0.1, y: 0.05 }, 1);
    closeTo(resized.points[0]!.x, 0.1);
    closeTo(resized.points[0]!.y, 0.05);
    closeTo(resized.points[2]!.x, 0.4);
    closeTo(resized.points[2]!.y, 0.4);
  });

  it('never makes a box smaller than the minimum', () => {
    const resized = resizeBox(box(0.2, 0.2, 0.2, 0.2), 'Right', { x: 0.1, y: 0.3 }, 1);
    closeTo(resized.points[1]!.x - resized.points[0]!.x, MIN_BOX_SIZE);
  });

  it('keeps the pointer on the picture', () => {
    const resized = resizeBox(box(0.7, 0.7, 0.1, 0.1), 'BottomRight', { x: 3, y: 3 }, 1);
    closeTo(resized.points[2]!.x, 1);
    closeTo(resized.points[2]!.y, 1);
  });

  it('resizes along its own sides when it is turned', () => {
    const turned = turnBoxTo(box(0.3, 0.3, 0.2, 0.1), 90, 1);
    expect(boxAngle(turned, 1)).toBe(90);
    // After a quarter turn the box's "right" handle is at the bottom of the screen.
    const before = handlePoint(turned, 'Right', 1);
    const resized = resizeBox(turned, 'Right', { x: before.x, y: before.y + 0.1 }, 1);
    closeTo(handlePoint(resized, 'Right', 1).y, before.y + 0.1);
    expect(boxAngle(resized, 1)).toBe(90);
  });

  it('does nothing to an outline', () => {
    const t = triangle();
    expect(resizeBox(t, 'Right', { x: 0.9, y: 0.5 }, 1)).toBe(t);
  });
});

describe('turning a box', () => {
  it('turns about its middle by the angle asked for', () => {
    const turned = turnBoxTo(box(0.4, 0.4, 0.2, 0.2), 45, 1);
    expect(boxAngle(turned, 1)).toBe(45);
    closeTo((turned.points[0]!.x + turned.points[2]!.x) / 2, 0.5);
    closeTo((turned.points[0]!.y + turned.points[2]!.y) / 2, 0.5);
  });

  it('keeps the same width and height on the screen on a wide picture', () => {
    const turned = turnBoxTo(box(0.4, 0.3, 0.1, 0.2), 30, 2);
    const [a, b, , d] = turned.points;
    closeTo(Math.hypot((b!.x - a!.x) * 2, b!.y - a!.y), 0.2);
    closeTo(Math.hypot((d!.x - a!.x) * 2, d!.y - a!.y), 0.2);
  });

  it('turns by 90 degrees each way and wraps around', () => {
    const start = box(0.4, 0.4, 0.2, 0.1);
    const right = turnBoxBy(start, 90, 1);
    expect(boxAngle(right, 1)).toBe(90);
    expect(boxAngle(turnBoxBy(right, 90, 1), 1)).toBe(180);
    expect(boxAngle(turnBoxBy(start, -90, 1), 1)).toBe(-90);
  });

  it('slides a box that would hang off the picture back inside', () => {
    const turned = turnBoxTo(box(0.0, 0.45, 0.3, 0.1), 90, 1);
    for (const p of turned.points) {
      expect(p.x).toBeGreaterThanOrEqual(-1e-9);
      expect(p.y).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('leaves a box alone when it could not fit at that angle', () => {
    const full = box(0, 0, 1, 1);
    expect(turnBoxTo(full, 45, 1)).toBe(full);
  });

  it('snaps to every 15 degrees', () => {
    expect(snapAngle(7)).toBe(0);
    expect(snapAngle(8)).toBe(15);
    expect(snapAngle(-52)).toBe(-45);
    expect(snapAngle(181)).toBe(180);
    expect(snapAngle(-179)).toBe(180);
  });

  it('works out the angle from a box to the pointer, with straight up as zero', () => {
    const b = box(0.4, 0.4, 0.2, 0.2);
    closeTo(angleToPointer(b, { x: 0.5, y: 0.1 }, 1), 0);
    closeTo(angleToPointer(b, { x: 0.9, y: 0.5 }, 1), 90);
    closeTo(angleToPointer(b, { x: 0.5, y: 0.9 }, 1), 180);
  });
});

describe('changing shape', () => {
  it('keeps the same four corners going from a box to an outline', () => {
    const b = box(0.2, 0.2, 0.2, 0.2);
    const o = toOutline(b);
    expect(o.shape).toBe(MapShape.Outline);
    expect(o.points).toEqual(b.points);
  });

  it('becomes the level box around an outline going the other way', () => {
    const b = toBox(triangle());
    expect(b.shape).toBe(MapShape.Box);
    expect(b.points).toEqual([
      { x: 0.2, y: 0.2 },
      { x: 0.6, y: 0.2 },
      { x: 0.6, y: 0.6 },
      { x: 0.2, y: 0.6 },
    ]);
  });
});

describe('the corners of an outline', () => {
  it('moves one corner and keeps it on the picture', () => {
    const moved = moveCorner(triangle(), 2, { x: 1.4, y: -1 });
    expect(moved.points[2]).toEqual({ x: 1, y: 0 });
    expect(moved.points[0]).toEqual({ x: 0.2, y: 0.2 });
  });

  it('finds the edge nearest to a tap and the point on it', () => {
    // Just below the top edge, a third of the way along it.
    const near = nearestOnEdges(triangle(), { x: 0.33, y: 0.25 }, 1)!;
    expect(near.after).toBe(0);
    closeTo(near.point.x, 0.33);
    closeTo(near.point.y, 0.2);
  });

  it('judges the nearest edge on the screen, not in fractions', () => {
    const tall: MapZone = {
      zoneId: 4,
      shape: MapShape.Outline,
      points: [
        { x: 0.1, y: 0.1 },
        { x: 0.2, y: 0.1 },
        { x: 0.2, y: 0.3 },
        { x: 0.1, y: 0.3 },
      ],
    };
    // 0.03 across is closer than 0.06 down on a square picture, and the other way round on a wide one.
    expect(nearestOnEdges(tall, { x: 0.23, y: 0.14 }, 1)!.after).toBe(1);
    expect(nearestOnEdges(tall, { x: 0.23, y: 0.14 }, 4)!.after).toBe(1);
    expect(nearestOnEdges(tall, { x: 0.15, y: 0.04 }, 1)!.after).toBe(0);
  });

  it('keeps a new corner away from the ends of an edge', () => {
    const t = triangle();
    // A tap right at a corner still lands a little way along the edge, not on the corner.
    const near = nearestOnEdges(t, { x: 0.2, y: 0.2 }, 1)!;
    expect(t.points.some((p) => p.x === near.point.x && p.y === near.point.y)).toBe(false);
  });

  it('allows between 3 and 16 corners', () => {
    const t = triangle();
    expect(canRemoveCorner(t)).toBe(false);
    expect(removeCorner(t, 0)).toBe(t);
    let z = t;
    for (let i = 0; i < 13; i++) z = insertCorner(z, 0).zone;
    expect(z.points).toHaveLength(16);
    expect(canAddCorner(z)).toBe(false);
    expect(insertCorner(z, 0)).toEqual({ zone: z, index: -1 });
    expect(canRemoveCorner(z)).toBe(true);
  });

  it('removes the chosen corner', () => {
    const four = insertCorner(triangle(), 1).zone;
    const fewer = removeCorner(four, 2);
    expect(fewer.points).toHaveLength(3);
    expect(fewer.points).toEqual(triangle().points);
  });

  it('does not add or remove corners on a box', () => {
    const b = box(0.2, 0.2, 0.2, 0.2);
    expect(canAddCorner(b)).toBe(false);
    expect(canRemoveCorner(b)).toBe(false);
    expect(moveCorner(b, 0, { x: 0, y: 0 })).toBe(b);
  });
});

describe('a pointer position', () => {
  const rect = { left: 100, top: 50, width: 200, height: 400 };

  it('is a fraction of the picture', () => {
    expect(pointerToFraction(200, 250, rect)).toEqual({ x: 0.5, y: 0.5 });
  });

  it('stays on the picture', () => {
    expect(pointerToFraction(0, 1000, rect)).toEqual({ x: 0, y: 1 });
  });
});

describe('the layout as a whole', () => {
  const layout: MapLayout = { aspect: 1, zones: [box(0.1, 0.1, 0.1, 0.1)] };

  it('places a zone, or replaces one that is already there', () => {
    const second: MapZone = { ...box(0.5, 0.5, 0.1, 0.1), zoneId: 2 };
    const two = placeZone(layout, second);
    expect(two.zones.map((z) => z.zoneId)).toEqual([1, 2]);
    const moved = placeZone(two, box(0.6, 0.6, 0.1, 0.1));
    expect(moved.zones).toHaveLength(2);
    expect(moved.zones.find((z) => z.zoneId === 1)?.points[0]).toEqual({ x: 0.6, y: 0.6 });
  });

  it('takes a zone off the map', () => {
    expect(unplaceZone(layout, 1).zones).toEqual([]);
    expect(layout.zones).toHaveLength(1);
  });

  it('lists zones with no place yet in output order, and counts the placed ones', () => {
    const zones = [zone(5, 3), zone(1, 1), zone(2, 2)];
    expect(unplacedZones(zones, layout).map((z) => z.output)).toEqual([2, 3]);
    expect(placedCount(zones, layout)).toBe(1);
  });

  it('does not count a placed zone that no longer exists', () => {
    expect(placedCount([zone(9, 1)], layout)).toBe(0);
    expect(withoutRemovedZones([zone(9, 1)], layout).zones).toEqual([]);
  });

  it('knows whether a layout has changed', () => {
    expect(sameLayout(layout, structuredClone(layout))).toBe(true);
    expect(sameLayout(layout, placeZone(layout, box(0.2, 0.2, 0.1, 0.1)))).toBe(false);
  });
});

describe('adding a corner on a chosen edge', () => {
  it('puts it at the point given on the edge that starts at the corner given', () => {
    const { zone: at } = insertCorner(triangle(), 1, { x: 0.55, y: 0.3 });
    expect(at.points[2]).toEqual({ x: 0.55, y: 0.3 });
  });

  it('puts it halfway along the edge that starts at the corner given', () => {
    const { zone: next, index } = insertCorner(triangle(), 1);
    expect(index).toBe(2);
    expect(next.points[2]).toEqual({ x: 0.5, y: 0.4 });
    expect(next.points).toHaveLength(4);
  });

  it('wraps round to the first corner for the last edge', () => {
    const { zone: next, index } = insertCorner(triangle(), 2);
    expect(index).toBe(3);
    closeTo(next.points[3]!.x, 0.3);
    closeTo(next.points[3]!.y, 0.4);
  });

  it('refuses on a box and past sixteen corners', () => {
    const b = box(0.2, 0.2, 0.2, 0.2);
    expect(insertCorner(b, 0)).toEqual({ zone: b, index: -1 });
    let z = triangle();
    for (let i = 0; i < 13; i++) z = insertCorner(z, 0).zone;
    expect(insertCorner(z, 0)).toEqual({ zone: z, index: -1 });
  });

  it('tells where the dot for an edge goes', () => {
    expect(edgeMiddle(triangle(), 0)).toEqual({ x: 0.4, y: 0.2 });
    expect(edgeMiddle(triangle(), 5)).toBeUndefined();
  });
});

describe('turning an outline', () => {
  const centre = { x: 0.4, y: 0.4 };

  it('finds the middle of the box around it', () => {
    expect(outlineCentre(triangle().points)).toEqual({ x: 0.4, y: 0.4 });
  });

  it('turns points a quarter turn clockwise about a centre', () => {
    const [a] = rotatePoints([{ x: 0.5, y: 0.4 }], 90, 1, centre);
    closeTo(a!.x, 0.4);
    closeTo(a!.y, 0.5);
  });

  it('turns on the screen, so a shape on a wide picture is not squashed', () => {
    const points = [
      { x: 0.2, y: 0.4 },
      { x: 0.6, y: 0.4 },
    ];
    const [a, b] = rotatePoints(points, 90, 2, { x: 0.4, y: 0.4 });
    // Eight tenths of a height long on screen before and after.
    closeTo(Math.hypot((b!.x - a!.x) * 2, b!.y - a!.y), 0.8);
    closeTo(a!.x, 0.4);
  });

  it('turns from the starting shape and never drifts', () => {
    const base = triangle();
    const turned = turnOutlineTo(base, base, 90, 1);
    const back = turnOutlineTo(turned, base, 0, 1);
    back.points.forEach((p, i) => {
      closeTo(p.x, base.points[i]!.x);
      closeTo(p.y, base.points[i]!.y);
    });
  });

  it('slides a shape that would hang off the picture back inside, and leaves one that cannot fit', () => {
    const nearEdge: MapZone = {
      zoneId: 3,
      shape: MapShape.Outline,
      points: [
        { x: 0.0, y: 0.45 },
        { x: 0.3, y: 0.45 },
        { x: 0.3, y: 0.55 },
      ],
    };
    const turned = turnOutlineTo(nearEdge, nearEdge, 90, 1);
    for (const p of turned.points) {
      expect(p.x).toBeGreaterThanOrEqual(-1e-9);
      expect(p.y).toBeLessThanOrEqual(1 + 1e-9);
    }
    const huge: MapZone = {
      ...nearEdge,
      points: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
      ],
    };
    expect(turnOutlineTo(huge, huge, 45, 1)).toBe(huge);
  });

  it('does nothing to a box', () => {
    const b = box(0.2, 0.2, 0.2, 0.2);
    expect(turnOutlineTo(b, b, 90, 1)).toBe(b);
  });

  it('puts the turn handle out from the middle, at the angle it is turned to', () => {
    const base = triangle();
    const up = outlineTurnHandle(base, 0, 1, 0.1);
    closeTo(up.x, 0.4);
    closeTo(up.y, 0.4 - 0.2 - 0.1);
    const right = outlineTurnHandle(base, 90, 1, 0.1);
    closeTo(right.x, 0.4 + 0.3);
    closeTo(right.y, 0.4);
  });
});
