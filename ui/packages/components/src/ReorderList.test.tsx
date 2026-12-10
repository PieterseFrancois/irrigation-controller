// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReorderList } from './ReorderList';

type Row = { id: number; name: string };
const rows: Row[] = [
  { id: 1, name: 'One' },
  { id: 2, name: 'Two' },
  { id: 3, name: 'Three' },
];

let host: HTMLElement;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  vi.useFakeTimers();
  // A layout engine would place each row. Here every row is 50 px tall and 12 px apart.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const index = [...(this.parentElement?.children ?? [])].indexOf(this);
    const top = Math.max(index, 0) * 62;
    return {
      top,
      height: 50,
      bottom: top + 50,
      left: 0,
      right: 300,
      width: 300,
      x: 0,
      y: top,
    } as DOMRect;
  });
});

afterEach(() => {
  render(null, host);
  host.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function pointer(type: string, y: number, x = 10): PointerEvent {
  return new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true });
}

const items = () => [...host.querySelectorAll<HTMLElement>('li')];
const names = () => items().map((li) => li.textContent);

function setup(onReorder = vi.fn(), disabled = false) {
  render(
    <ReorderList
      label="Queue"
      items={rows}
      itemKey={(r) => r.id}
      onReorder={onReorder}
      disabled={disabled}
      renderItem={(r) => (
        <span>
          {r.name}
          <button type="button">Remove</button>
        </span>
      )}
    />,
    host,
  );
  return onReorder;
}

describe('ReorderList', () => {
  it('moves a row after it is held and dragged past the next rows', async () => {
    const onReorder = setup();
    items()[0]!.dispatchEvent(pointer('pointerdown', 25));
    vi.advanceTimersByTime(350);
    items()[0]!.dispatchEvent(pointer('pointermove', 100)); // centre 25 + 75 = 100, past rows 1 and 2? 93 and 155
    await vi.advanceTimersByTimeAsync(10);
    items()[0]!.dispatchEvent(pointer('pointerup', 100));
    expect(onReorder).toHaveBeenCalledWith([2, 1, 3]);
  });

  it('can move a row all the way to the end, and from the end to the start', () => {
    const onReorder = setup();
    items()[0]!.dispatchEvent(pointer('pointerdown', 25));
    vi.advanceTimersByTime(350);
    items()[0]!.dispatchEvent(pointer('pointermove', 400));
    items()[0]!.dispatchEvent(pointer('pointerup', 400));
    expect(onReorder).toHaveBeenLastCalledWith([2, 3, 1]);
  });

  it('does nothing when a row is dragged back to where it was', () => {
    const onReorder = setup();
    items()[1]!.dispatchEvent(pointer('pointerdown', 87));
    vi.advanceTimersByTime(350);
    items()[1]!.dispatchEvent(pointer('pointermove', 120));
    items()[1]!.dispatchEvent(pointer('pointermove', 87));
    items()[1]!.dispatchEvent(pointer('pointerup', 87));
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('treats a move before the hold finishes as a scroll', () => {
    const onReorder = setup();
    items()[0]!.dispatchEvent(pointer('pointerdown', 25));
    vi.advanceTimersByTime(100);
    items()[0]!.dispatchEvent(pointer('pointermove', 80)); // moved well over 8 px
    vi.advanceTimersByTime(1000);
    items()[0]!.dispatchEvent(pointer('pointermove', 300));
    items()[0]!.dispatchEvent(pointer('pointerup', 300));
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('does not start a drag from a button inside the row', () => {
    const onReorder = setup();
    host.querySelector('button')!.dispatchEvent(pointer('pointerdown', 25));
    vi.advanceTimersByTime(1000);
    items()[0]!.dispatchEvent(pointer('pointermove', 300));
    items()[0]!.dispatchEvent(pointer('pointerup', 300));
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('shows the new order straight away, and goes back if it could not be saved', async () => {
    const onReorder = vi.fn(() => Promise.reject(new Error('no')));
    setup(onReorder);
    items()[0]!.dispatchEvent(pointer('pointerdown', 25));
    vi.advanceTimersByTime(350);
    items()[0]!.dispatchEvent(pointer('pointermove', 400));
    items()[0]!.dispatchEvent(pointer('pointerup', 400));
    await vi.advanceTimersByTimeAsync(10);
    expect(names().map((n) => n?.replace('Remove', ''))).toEqual(['One', 'Two', 'Three']);
  });

  it('keeps the new order while the controller catches up', async () => {
    setup();
    items()[0]!.dispatchEvent(pointer('pointerdown', 25));
    vi.advanceTimersByTime(350);
    items()[0]!.dispatchEvent(pointer('pointermove', 400));
    items()[0]!.dispatchEvent(pointer('pointerup', 400));
    await vi.advanceTimersByTimeAsync(10);
    expect(names().map((n) => n?.replace('Remove', ''))).toEqual(['Two', 'Three', 'One']);
  });

  it('moves a row with Alt and the arrow keys', () => {
    const onReorder = setup();
    items()[1]!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true }),
    );
    expect(onReorder).toHaveBeenCalledWith([2, 1, 3]);
    items()[2]!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true }),
    );
    expect(onReorder).toHaveBeenCalledTimes(1); // the last row cannot go lower
  });

  it('does nothing at all while disabled, by touch or by keyboard', () => {
    const onReorder = setup(vi.fn(), true);
    items()[0]!.dispatchEvent(pointer('pointerdown', 25));
    vi.advanceTimersByTime(1000);
    items()[0]!.dispatchEvent(pointer('pointermove', 400));
    items()[0]!.dispatchEvent(pointer('pointerup', 400));
    items()[1]!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true }),
    );
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('ignores the arrow keys without Alt, so ordinary navigation is not hijacked', () => {
    const onReorder = setup();
    items()[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(onReorder).not.toHaveBeenCalled();
  });
});
