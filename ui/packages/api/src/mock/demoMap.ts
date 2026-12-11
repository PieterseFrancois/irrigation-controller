// SPDX-License-Identifier: MIT
import { MapShape, type MapLayout, type MapPoint, type MapZone } from '../types';

/** A box as four points, clockwise from the top left. */
function box(zoneId: number, x: number, y: number, w: number, h: number): MapZone {
  const points: MapPoint[] = [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
  return { zoneId, shape: MapShape.Box, points };
}

/** The demo garden: the first eight zones of the mock's seed, in zone id order. */
export function demoLayout(): MapLayout {
  return {
    aspect: 1,
    zones: [
      box(1, 0.06, 0.06, 0.38, 0.28),
      box(2, 0.5, 0.06, 0.44, 0.28),
      box(3, 0.06, 0.42, 0.26, 0.2),
      box(4, 0.06, 0.68, 0.26, 0.22),
      box(5, 0.38, 0.42, 0.1, 0.48),
      box(6, 0.54, 0.68, 0.2, 0.22),
      box(7, 0.8, 0.42, 0.14, 0.48),
      {
        zoneId: 8,
        shape: MapShape.Outline,
        points: [
          { x: 0.54, y: 0.42 },
          { x: 0.74, y: 0.42 },
          { x: 0.74, y: 0.62 },
          { x: 0.62, y: 0.62 },
          { x: 0.54, y: 0.55 },
        ],
      },
    ],
  };
}

/** A made-up square garden picture (square is the editor's default crop) for the demo: lawn, a house and a path. A real one is uploaded later. */
export const DEMO_MAP_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">' +
      '<rect width="400" height="400" fill="#35603f"/>' +
      '<rect x="150" y="160" width="90" height="64" fill="#6f7a73"/>' +
      '<path d="M150 160 L195 128 L240 160 Z" fill="#7d867f"/>' +
      '<path d="M0 273 C120 253 260 287 400 267" stroke="#a89f7e" stroke-width="12" fill="none"/>' +
      '<circle cx="355" cy="200" r="16" fill="#27492f"/>' +
      '<circle cx="48" cy="187" r="14" fill="#27492f"/>' +
      '</svg>',
  );
