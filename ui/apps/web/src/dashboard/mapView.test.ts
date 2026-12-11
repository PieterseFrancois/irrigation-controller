// SPDX-License-Identifier: MIT
import { beforeEach, describe, expect, it } from 'vitest';
import { MapView, chooseView, chosenView, currentView } from './mapView';

describe('currentView', () => {
  it('starts on the map when there is one, and on the list when there is not', () => {
    expect(currentView(undefined, true)).toBe(MapView.Map);
    expect(currentView(undefined, false)).toBe(MapView.List);
  });

  it('keeps what the person chose', () => {
    expect(currentView(MapView.List, true)).toBe(MapView.List);
    expect(currentView(MapView.Map, false)).toBe(MapView.Map);
  });
});

describe('chooseView', () => {
  beforeEach(() => {
    chosenView.value = undefined;
  });

  it('remembers the choice', () => {
    chooseView(MapView.List);
    expect(chosenView.value).toBe(MapView.List);
  });
});
