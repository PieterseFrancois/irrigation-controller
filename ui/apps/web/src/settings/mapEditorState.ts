// SPDX-License-Identifier: MIT
import { LineWeight, MapShape, type MapLayout, type MapPoint, type MapZone } from '@irrigation/api';
import {
  canAddCorner,
  canRemoveCorner,
  insertCorner,
  nearestOnEdges,
  moveZone,
  newBox,
  placeZone,
  removeCorner,
  sameLayout,
  toBox,
  toOutline,
  turnBoxTo,
  turnOutlineTo,
  unplaceZone,
} from './mapEdit';

/**
 * Everything the map editor remembers, as plain data, with each user action as a function that
 * returns the next state. The layout is what will be saved. The rest is what is picked right now.
 */
export type EditorState = {
  layout: MapLayout;
  /** Earlier layouts, newest last, for Undo. */
  history: MapLayout[];
  /** The zone being edited. */
  selected?: number;
  /** The corner of an outline picked to be removed. */
  corner?: number;
  /** A zone picked from the tray that will be placed by the next tap on the map. */
  armed?: number;
  /** The round turn handle is showing. */
  turning: boolean;
  /** An outline as it was when turning began, which it is turned from. */
  turnBase?: MapZone;
  /** How far an outline is turned from `turnBase`, in degrees. */
  turnDelta: number;
  /** The next tap on an edge of the selected outline adds a corner there. */
  adding: boolean;
  /** What happened last, for the line over the map. */
  note?: EditorNote;
};

export enum EditorNote {
  CornerAdded = 'CornerAdded',
  CornerSelected = 'CornerSelected',
}

/** How many steps Undo can go back. */
export const HISTORY_LIMIT = 50;

export const startEditor = (layout: MapLayout): EditorState => ({
  layout,
  history: [],
  turning: false,
  adding: false,
  turnDelta: 0,
});

const remember = (state: EditorState): EditorState['history'] =>
  [...state.history, state.layout].slice(-HISTORY_LIMIT);

export const selectedZone = (state: EditorState): MapZone | undefined =>
  state.layout.zones.find((z) => z.zoneId === state.selected);

/** Pick a zone from the tray, to be placed by the next tap on the map. Picking it again lets go. */
export function arm(state: EditorState, zoneId: number): EditorState {
  return {
    ...state,
    armed: state.armed === zoneId ? undefined : zoneId,
    selected: undefined,
    corner: undefined,
    turning: false,
    adding: false,
    note: undefined,
  };
}

/** Pick a zone on the map to edit, or nothing. Picking the same zone again changes nothing. */
export function select(state: EditorState, zoneId: number | undefined): EditorState {
  if (zoneId !== undefined && zoneId === state.selected) return { ...state, armed: undefined };
  return {
    ...state,
    selected: zoneId,
    corner: undefined,
    armed: undefined,
    turning: false,
    adding: false,
    note: undefined,
  };
}

/** Pick a corner of the selected outline, or let go of it. */
export function selectCorner(state: EditorState, index: number | undefined): EditorState {
  return {
    ...state,
    corner: index,
    adding: false,
    note: index === undefined ? undefined : EditorNote.CornerSelected,
  };
}

/** Put a zone from the tray on the map where it was dropped or tapped. */
export function placeAt(
  state: EditorState,
  zoneId: number,
  at: MapPoint,
  aspect: number,
): EditorState {
  return {
    ...state,
    layout: placeZone(state.layout, newBox(zoneId, at, aspect)),
    history: remember(state),
    selected: zoneId,
    armed: undefined,
    corner: undefined,
    turning: false,
    adding: false,
    note: undefined,
  };
}

/** Call once when a drag starts, so the whole drag is one step of Undo. */
export function beginChange(state: EditorState): EditorState {
  return { ...state, history: remember(state) };
}

/** Replace the selected zone while it is being dragged. Does not add a step of Undo. */
export function updateSelected(state: EditorState, zone: MapZone): EditorState {
  if (zone.zoneId !== state.selected) return state;
  return { ...state, layout: placeZone(state.layout, zone) };
}

/** Move the selected zone with a key. Each key press is its own step of Undo. */
export function nudgeSelected(state: EditorState, dx: number, dy: number): EditorState {
  const zone = selectedZone(state);
  return zone ? updateSelected(beginChange(state), moveZone(zone, dx, dy)) : state;
}

export function setShape(state: EditorState, shape: MapShape): EditorState {
  const zone = selectedZone(state);
  if (!zone || zone.shape === shape) return state;
  const next = shape === MapShape.Box ? toBox(zone) : toOutline(zone);
  return {
    ...updateSelected(beginChange(state), next),
    corner: undefined,
    turning: false,
    adding: false,
    note: undefined,
  };
}

/** Start or stop choosing an edge to add a corner to. */
export function setAdding(state: EditorState, adding: boolean): EditorState {
  const zone = selectedZone(state);
  const can = zone !== undefined && canAddCorner(zone);
  return { ...state, adding: adding && can, corner: undefined, note: undefined };
}

/** Add a corner on the edge nearest to where the person tapped, and pick it. */
export function addCornerAt(state: EditorState, at: MapPoint, aspect: number): EditorState {
  const zone = selectedZone(state);
  if (!zone || !canAddCorner(zone)) return { ...state, adding: false };
  const near = nearestOnEdges(zone, at, aspect);
  if (!near) return { ...state, adding: false };
  const { zone: next, index } = insertCorner(zone, near.after, near.point);
  return {
    ...updateSelected(beginChange(state), next),
    corner: index,
    adding: false,
    note: EditorNote.CornerAdded,
  };
}

/** Add a corner halfway along one edge, from the small dot on it. */
export function addCornerOnEdge(state: EditorState, after: number): EditorState {
  const zone = selectedZone(state);
  if (!zone || !canAddCorner(zone)) return state;
  const { zone: next, index } = insertCorner(zone, after);
  return {
    ...updateSelected(beginChange(state), next),
    corner: index,
    adding: false,
    note: EditorNote.CornerAdded,
  };
}

export function removeSelectedCorner(state: EditorState): EditorState {
  const zone = selectedZone(state);
  if (!zone || state.corner === undefined || !canRemoveCorner(zone)) return state;
  return {
    ...updateSelected(beginChange(state), removeCorner(zone, state.corner)),
    corner: undefined,
    note: undefined,
  };
}

/** Show or hide the round turn handle on the selected zone. An outline turns from how it is now. */
export function setTurning(state: EditorState, turning: boolean): EditorState {
  const zone = selectedZone(state);
  if (!zone || !turning) return { ...state, turning: false, adding: false, note: undefined };
  return {
    ...state,
    turning: true,
    adding: false,
    corner: undefined,
    turnBase: zone,
    turnDelta: 0,
    note: undefined,
  };
}

/** Turn the selected outline to `delta` degrees from where turning began. Not a step of Undo by itself. */
export function applyOutlineTurn(state: EditorState, delta: number, aspect: number): EditorState {
  const zone = selectedZone(state);
  if (!zone || zone.shape !== MapShape.Outline || !state.turnBase) return state;
  const next = turnOutlineTo(zone, state.turnBase, delta, aspect);
  return { ...updateSelected(state, next), turnDelta: delta };
}

/** Turn the selected outline by a number of degrees, from a button. One step of Undo. */
export function turnOutlineBy(state: EditorState, deg: number, aspect: number): EditorState {
  const to = Math.round((((state.turnDelta + deg + 180) % 360) + 360) % 360) - 180;
  return applyOutlineTurn(beginChange(state), to, aspect);
}

/** Turn the selected box to an angle, from a button. A drag does its own beginChange. */
export function turnSelectedTo(state: EditorState, deg: number, aspect: number): EditorState {
  const zone = selectedZone(state);
  if (!zone || zone.shape !== MapShape.Box) return state;
  return updateSelected(beginChange(state), turnBoxTo(zone, deg, aspect));
}

/** Choose how heavily the zones are drawn. It is part of the layout, so it is saved with it and can be undone. */
export function setLineWeight(state: EditorState, lines: LineWeight): EditorState {
  if ((state.layout.lines ?? LineWeight.Auto) === lines) return state;
  return { ...state, layout: { ...state.layout, lines }, history: remember(state) };
}

/** Take the selected zone off the map. It goes back to the tray. */
export function removeSelected(state: EditorState): EditorState {
  if (state.selected === undefined) return state;
  return {
    ...state,
    layout: unplaceZone(state.layout, state.selected),
    history: remember(state),
    selected: undefined,
    corner: undefined,
    turning: false,
    adding: false,
    note: undefined,
  };
}

/** Go back one step. */
export function undo(state: EditorState): EditorState {
  const previous = state.history[state.history.length - 1];
  if (!previous) return state;
  const stillThere = previous.zones.some((z) => z.zoneId === state.selected);
  return {
    ...state,
    layout: previous,
    history: state.history.slice(0, -1),
    selected: stillThere ? state.selected : undefined,
    corner: undefined,
    turning: false,
    adding: false,
    note: undefined,
  };
}

/** Whether there is something to save. */
export const isDirty = (state: EditorState, saved: MapLayout): boolean =>
  !sameLayout(state.layout, saved);

/** How the editor is laid out: the tray under the map, beside it on a tablet held upright, or a list at its side. */
export enum EditorLayout {
  Phone = 'Phone',
  TabletUpright = 'TabletUpright',
  TabletSideways = 'TabletSideways',
}

/** The line shown above the map, for what to do next. */
export function hint(
  state: EditorState,
  zoneName: string | undefined,
  layout: EditorLayout | boolean,
): string {
  const zone = selectedZone(state);
  if (state.note === EditorNote.CornerAdded) return 'Corner added. Drag it into place.';
  if (state.note === EditorNote.CornerSelected) {
    return 'Corner selected. A zone needs at least 3 corners.';
  }
  if (state.armed !== undefined) {
    return zoneName ? `Tap the map to place ${zoneName}.` : 'Tap the map to place the zone.';
  }
  if (zone && state.adding) return 'Tap the edge where the new corner goes.';
  if (zone && state.turning) return 'Drag the round handle to turn the zone.';
  if (zone) {
    return zone.shape === MapShape.Box
      ? 'Drag to move. Drag a square to resize.'
      : 'Drag a corner, or tap a small dot to add one.';
  }
  const where =
    layout === true ? EditorLayout.TabletSideways : layout === false ? EditorLayout.Phone : layout;
  if (where === EditorLayout.TabletSideways) return 'Drag a zone from the list onto the map.';
  if (where === EditorLayout.TabletUpright) return 'Drag a zone from the tray onto the map.';
  return 'Drag a zone from the tray onto its place in the garden, or tap a zone and then tap the map.';
}
