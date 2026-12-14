// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { LineWeight, MapShape, type MapLayout, type MapZone } from '@irrigation/api';
import {
  EditorNote,
  HISTORY_LIMIT,
  addCornerOnEdge,
  addCornerAt,
  applyOutlineTurn,
  arm,
  beginChange,
  hint,
  isDirty,
  nudgeSelected,
  placeAt,
  removeSelected,
  removeSelectedCorner,
  select,
  setLineWeight,
  selectCorner,
  setAdding,
  selectedZone,
  setShape,
  setTurning,
  startEditor,
  turnOutlineBy,
  turnSelectedTo,
  undo,
  updateSelected,
  type EditorState,
} from './mapEditorState';
import { boxAngle, moveZone } from './mapEdit';

const empty: MapLayout = { aspect: 1, zones: [] };
const placed = (zoneId: number, at = { x: 0.5, y: 0.5 }): EditorState =>
  placeAt(startEditor(empty), zoneId, at, 1);

describe('placing a zone', () => {
  it('puts a box where it was dropped, picks it and lets go of the tray', () => {
    const armed = arm(startEditor(empty), 4);
    const next = placeAt(armed, 4, { x: 0.5, y: 0.5 }, 1);
    expect(next.layout.zones.map((z) => z.zoneId)).toEqual([4]);
    expect(next.layout.zones[0]?.shape).toBe(MapShape.Box);
    expect(next.selected).toBe(4);
    expect(next.armed).toBeUndefined();
  });

  it('does not change the state it was given', () => {
    const before = startEditor(empty);
    placeAt(before, 4, { x: 0.5, y: 0.5 }, 1);
    expect(before.layout.zones).toEqual([]);
    expect(before.history).toEqual([]);
  });

  it('counts as one step of Undo', () => {
    const next = placed(4);
    expect(next.history).toEqual([empty]);
    expect(undo(next).layout).toEqual(empty);
    expect(undo(next).selected).toBeUndefined();
  });
});

describe('picking from the tray', () => {
  it('arms a zone, and picking it again lets go', () => {
    const one = arm(startEditor(empty), 2);
    expect(one.armed).toBe(2);
    expect(arm(one, 2).armed).toBeUndefined();
    expect(arm(one, 3).armed).toBe(3);
  });

  it('lets go of a zone picked on the map', () => {
    const state = arm(placed(1), 2);
    expect(state.selected).toBeUndefined();
  });
});

describe('selecting', () => {
  it('picks a zone on the map and clears the tray pick', () => {
    const state = select(arm(placed(1), 2), 1);
    expect(state.selected).toBe(1);
    expect(state.armed).toBeUndefined();
  });

  it('keeps the picked corner when the same zone is tapped again', () => {
    const state = selectCorner(setShape(placed(1), MapShape.Outline), 2);
    expect(select(state, 1).corner).toBe(2);
    expect(select(state, undefined).corner).toBeUndefined();
  });
});

describe('dragging', () => {
  it('is one step of Undo however many moves it has', () => {
    let state = beginChange(placed(1));
    const before = state.history.length;
    for (let i = 0; i < 5; i++) {
      state = updateSelected(state, moveZone(selectedZone(state)!, 0.01, 0));
    }
    expect(state.history).toHaveLength(before);
    expect(undo(state).layout.zones[0]?.points[0]?.x).toBeCloseTo(0.43, 6);
  });

  it('ignores an update for a zone that is not selected', () => {
    const state = placed(1);
    const other: MapZone = { ...selectedZone(state)!, zoneId: 9 };
    expect(updateSelected(state, other)).toBe(state);
  });

  it('nudges with a key as its own step of Undo', () => {
    const state = nudgeSelected(placed(1), 0.01, 0);
    expect(state.history).toHaveLength(2);
    expect(nudgeSelected(startEditor(empty), 0.01, 0).layout).toEqual(empty);
  });
});

describe('shape and corners', () => {
  it('makes an outline from a box and a box from an outline', () => {
    const outline = setShape(placed(1), MapShape.Outline);
    expect(selectedZone(outline)?.shape).toBe(MapShape.Outline);
    expect(selectedZone(setShape(outline, MapShape.Box))?.shape).toBe(MapShape.Box);
  });

  it('waits for a tap on an edge, then adds the corner there, picks it and says so', () => {
    const outline = setShape(placed(1), MapShape.Outline);
    const waiting = setAdding(outline, true);
    expect(waiting.adding).toBe(true);
    expect(hint(waiting, undefined, false)).toBe('Tap the edge where the new corner goes.');
    // The zone is a box around 0.43 to 0.57. A tap just outside its top edge lands on that edge.
    const next = addCornerAt(waiting, { x: 0.5, y: 0.4 }, 1);
    expect(selectedZone(next)?.points).toHaveLength(5);
    expect(selectedZone(next)?.points[1]?.y).toBeCloseTo(0.43, 6);
    expect(selectedZone(next)?.points[1]?.x).toBeCloseTo(0.5, 6);
    expect(next.corner).toBe(1);
    expect(next.adding).toBe(false);
    expect(next.note).toBe(EditorNote.CornerAdded);
    expect(hint(next, undefined, false)).toBe('Corner added. Drag it into place.');
  });

  it('can be cancelled, and is off for a box or when picking something else', () => {
    const outline = setAdding(setShape(placed(1), MapShape.Outline), true);
    expect(setAdding(outline, false).adding).toBe(false);
    expect(setAdding(placed(1), true).adding).toBe(false);
    expect(select(outline, undefined).adding).toBe(false);
    expect(selectCorner(outline, 0).adding).toBe(false);
  });

  it('adds a corner from the dot on an edge', () => {
    const outline = setShape(placed(1), MapShape.Outline);
    const next = addCornerOnEdge(outline, 0);
    expect(next.corner).toBe(1);
    expect(selectedZone(next)?.points).toHaveLength(5);
  });

  it('removes the picked corner, down to three, and no further', () => {
    let state = setShape(placed(1), MapShape.Outline);
    expect(removeSelectedCorner(state)).toBe(state);
    state = removeSelectedCorner(selectCorner(state, 1));
    expect(selectedZone(state)?.points).toHaveLength(3);
    expect(state.corner).toBeUndefined();
    expect(removeSelectedCorner(selectCorner(state, 0))).toEqual(selectCorner(state, 0));
  });

  it('says a corner is picked and how many a zone needs', () => {
    const state = selectCorner(setShape(placed(1), MapShape.Outline), 0);
    expect(hint(state, undefined, false)).toBe('Corner selected. A zone needs at least 3 corners.');
  });

  it('does nothing for a box', () => {
    const state = placed(1);
    expect(addCornerAt(state, { x: 0.5, y: 0.5 }, 1).layout).toEqual(state.layout);
    expect(addCornerOnEdge(state, 0)).toBe(state);
  });
});

describe('turning', () => {
  it('shows the turn handle on a box and on an outline', () => {
    expect(setTurning(placed(1), true).turning).toBe(true);
    expect(setTurning(setShape(placed(1), MapShape.Outline), true).turning).toBe(true);
    expect(setTurning(placed(1), false).turning).toBe(false);
  });

  it('turns an outline from how it was when turning began, so turning back leaves it exactly as it was', () => {
    const outline = setTurning(setShape(placed(1), MapShape.Outline), true);
    const before = selectedZone(outline)!.points;
    const turned = turnOutlineBy(outline, 90, 1);
    expect(turned.turnDelta).toBe(90);
    expect(selectedZone(turned)!.points).not.toEqual(before);
    const back = turnOutlineBy(turned, -90, 1);
    expect(back.turnDelta).toBe(0);
    selectedZone(back)!.points.forEach((p, i) => {
      expect(p.x).toBeCloseTo(before[i]!.x, 9);
      expect(p.y).toBeCloseTo(before[i]!.y, 9);
    });
  });

  it('turns an outline a half turn and wraps the angle', () => {
    const outline = setTurning(setShape(placed(1), MapShape.Outline), true);
    expect(turnOutlineBy(turnOutlineBy(outline, 90, 1), 90, 1).turnDelta).toBe(-180);
    expect(turnOutlineBy(outline, -90, 1).turnDelta).toBe(-90);
  });

  it('turns an outline from a drag and each button press is one step of Undo', () => {
    const outline = setTurning(setShape(placed(1), MapShape.Outline), true);
    const dragged = applyOutlineTurn(beginChange(outline), 45, 1);
    expect(dragged.turnDelta).toBe(45);
    expect(dragged.history).toHaveLength(outline.history.length + 1);
    expect(applyOutlineTurn(dragged, 60, 1).history).toHaveLength(dragged.history.length);
    expect(turnOutlineBy(outline, 90, 1).history).toHaveLength(outline.history.length + 1);
  });

  it('does nothing for a box, or when turning has not begun', () => {
    const box = placed(1);
    expect(applyOutlineTurn(box, 90, 1)).toBe(box);
    const outline = setShape(placed(1), MapShape.Outline);
    expect(applyOutlineTurn(outline, 90, 1)).toBe(outline);
  });

  it('turns to an angle and can be undone', () => {
    const state = turnSelectedTo(placed(1), 90, 1);
    expect(boxAngle(selectedZone(state)!, 1)).toBe(90);
    expect(boxAngle(selectedZone(undo(state))!, 1)).toBe(0);
  });

  it('stops turning when another zone is picked', () => {
    const two = placeAt(placed(1), 2, { x: 0.2, y: 0.2 }, 1);
    expect(select(setTurning(two, true), 1).turning).toBe(false);
  });
});

describe('removing and undoing', () => {
  it('takes the selected zone off the map and back to the tray', () => {
    const state = removeSelected(placed(1));
    expect(state.layout.zones).toEqual([]);
    expect(state.selected).toBeUndefined();
    expect(undo(state).layout.zones).toHaveLength(1);
  });

  it('does nothing with nothing selected', () => {
    const state = startEditor(empty);
    expect(removeSelected(state)).toBe(state);
    expect(undo(state)).toBe(state);
  });

  it('keeps only the last 50 steps', () => {
    let state = placed(1);
    for (let i = 0; i < 80; i++) state = nudgeSelected(state, 0.001, 0);
    expect(state.history).toHaveLength(HISTORY_LIMIT);
  });
});

describe('what there is to save', () => {
  it('is dirty once something changed, and clean again after undoing it all', () => {
    const state = placed(1);
    expect(isDirty(startEditor(empty), empty)).toBe(false);
    expect(isDirty(state, empty)).toBe(true);
    expect(isDirty(undo(state), empty)).toBe(false);
  });
});

describe('the hint over the map', () => {
  it('tells a new editor how to place a zone, for a phone and for a wide screen', () => {
    expect(hint(startEditor(empty), undefined, false)).toContain('tap a zone and then tap the map');
    expect(hint(startEditor(empty), undefined, true)).toBe(
      'Drag a zone from the list onto the map.',
    );
  });

  it('names the zone that is waiting for a tap', () => {
    expect(hint(arm(startEditor(empty), 3), 'Herb garden', false)).toBe(
      'Tap the map to place Herb garden.',
    );
  });

  it('explains a picked box, an outline and the turn handle', () => {
    const box = placed(1);
    expect(hint(box, undefined, false)).toBe('Drag to move. Drag a square to resize.');
    expect(hint(setTurning(box, true), undefined, false)).toBe(
      'Drag the round handle to turn the zone.',
    );
    expect(hint(setShape(box, MapShape.Outline), undefined, false)).toContain('tap a small dot');
  });
});

describe('how the zones are drawn', () => {
  it('is part of the layout, makes it dirty, and can be undone', () => {
    const state = setLineWeight(startEditor(empty), LineWeight.Strong);
    expect(state.layout.lines).toBe(LineWeight.Strong);
    expect(isDirty(state, empty)).toBe(true);
    expect(undo(state).layout.lines).toBeUndefined();
    expect(isDirty(undo(state), empty)).toBe(false);
  });

  it('does nothing when it is chosen again, and Auto is the same as nothing chosen', () => {
    const start = startEditor(empty);
    expect(setLineWeight(start, LineWeight.Auto)).toBe(start);
    const strong = setLineWeight(start, LineWeight.Strong);
    expect(setLineWeight(strong, LineWeight.Strong)).toBe(strong);
  });
});
