// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./mapImage', async () => {
  const actual = await vi.importActual<typeof import('./mapImage')>('./mapImage');
  return { ...actual, drawPreview: vi.fn() };
});

import { CropScreen } from './CropScreen';
import { drawPreview } from './mapImage';

const picture = { width: 4000, height: 3000, close: vi.fn() } as unknown as ImageBitmap;
let host: HTMLElement;
const onUse = vi.fn();
const onCancel = vi.fn();

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
  vi.clearAllMocks();
});

const show = (props: { busy?: boolean; problem?: string } = {}) =>
  act(() => {
    render(
      <CropScreen
        picture={picture}
        busy={props.busy ?? false}
        problem={props.problem}
        onUse={onUse}
        onCancel={onCancel}
      />,
      host,
    );
  });
// The crop screen is a region over the page, not a dialog, so the tab bar stays in view.
const dialog = () => document.querySelector<HTMLElement>('[role="region"]')!;
const button = (text: string) =>
  [...dialog().querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  )!;
const radio = (text: string) =>
  [...dialog().querySelectorAll<HTMLElement>('[role="radio"]')].find((b) =>
    b.textContent?.includes(text),
  )!;
const click = (el: Element) =>
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
const key = (el: Element, name: string, shiftKey = false) =>
  act(() => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: name, shiftKey, bubbles: true }));
  });
const frame = () => dialog().querySelector<HTMLElement>('[role="group"]')!;
const used = () =>
  onUse.mock.calls.at(-1) as [number, { x: number; y: number; width: number; height: number }];

describe('the crop screen', () => {
  it('starts with the biggest square in the middle and draws the picture', async () => {
    await show();
    expect(dialog().textContent).toContain('Crop the picture');
    expect(drawPreview).toHaveBeenCalledWith(expect.anything(), picture, 0);
    await click(button('Use this picture'));
    expect(used()).toEqual([0, { x: 500, y: 0, width: 3000, height: 3000 }]);
  });

  it('switches shape: portrait is three wide to four tall, free keeps what it has', async () => {
    await show();
    await click(radio('Portrait'));
    await click(button('Use this picture'));
    const [, portrait] = used();
    expect(portrait.width / portrait.height).toBeCloseTo(0.75, 6);
    await click(radio('Free'));
    await click(button('Use this picture'));
    expect(used()[1]).toEqual(portrait);
  });

  it('turns the picture a quarter at a time and picks a new frame that fits', async () => {
    await show();
    await click(button('Rotate right'));
    expect(drawPreview).toHaveBeenLastCalledWith(expect.anything(), picture, 90);
    await click(button('Use this picture'));
    // Turned, the picture is 3000 wide and 4000 tall, so the biggest square is 3000 across.
    expect(used()).toEqual([90, { x: 0, y: 500, width: 3000, height: 3000 }]);
    await click(button('Rotate left'));
    await click(button('Rotate left'));
    await click(button('Use this picture'));
    expect(used()[0]).toBe(270);
  });

  it('moves the frame with the arrow keys, ten times as far with Shift, and stops at the edge', async () => {
    await show();
    await key(frame(), 'ArrowRight');
    await click(button('Use this picture'));
    expect(used()[1].x).toBe(530);
    await key(frame(), 'ArrowRight', true);
    await click(button('Use this picture'));
    expect(used()[1].x).toBe(830);
    await key(frame(), 'ArrowRight', true);
    await key(frame(), 'ArrowRight', true);
    await key(frame(), 'ArrowRight', true);
    await click(button('Use this picture'));
    expect(used()[1].x).toBe(1000);
  });

  it('resizes from a corner with the keyboard and keeps the shape', async () => {
    await show();
    const corner = dialog().querySelector<HTMLElement>('button[aria-label="Bottom right corner"]')!;
    await key(corner, 'ArrowLeft', true);
    await click(button('Use this picture'));
    const [, crop] = used();
    expect(crop.width).toBeCloseTo(crop.height, 6);
    expect(crop.width).toBeLessThan(3000);
    expect(crop.x).toBe(500);
  });

  it('moves and resizes by dragging', async () => {
    await show();
    const stage = dialog().querySelector<HTMLElement>('canvas')!.parentElement!;
    // 400 by 300 on screen for a 4000 by 3000 picture: ten picture pixels to a screen pixel.
    stage.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 400,
        height: 300,
        right: 400,
        bottom: 300,
        x: 0,
        y: 0,
      }) as DOMRect;
    const pointer = (type: string, x: number, y: number) =>
      new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }) as unknown as PointerEvent;
    await click(radio('Free'));
    await act(() => {
      frame().dispatchEvent(pointer('pointerdown', 200, 150));
      frame().dispatchEvent(pointer('pointermove', 190, 150));
      frame().dispatchEvent(pointer('pointerup', 190, 150));
    });
    await click(button('Use this picture'));
    expect(used()[1].x).toBe(400);
    const corner = dialog().querySelector<HTMLElement>('button[aria-label="Bottom right corner"]')!;
    await act(() => {
      corner.dispatchEvent(pointer('pointerdown', 340, 300));
      corner.dispatchEvent(pointer('pointermove', 340, 200));
      corner.dispatchEvent(pointer('pointerup', 340, 200));
    });
    await click(button('Use this picture'));
    expect(used()[1]).toEqual({ x: 400, y: 0, width: 3000, height: 2000 });
  });

  it('names the controls, says what to do, and can be closed', async () => {
    await show();
    expect(dialog().textContent).toContain(
      'Drag the corners so the whole garden is inside the frame.',
    );
    for (const name of [
      'Top left corner',
      'Top right corner',
      'Bottom right corner',
      'Bottom left corner',
    ]) {
      expect(dialog().querySelector(`button[aria-label="${name}"]`)).not.toBeNull();
    }
    await click(dialog().querySelector('button[aria-label="Close"]')!);
    expect(onCancel).toHaveBeenCalled();
  });

  it('shows a problem and stops the button while it is working', async () => {
    await show({ busy: true, problem: 'Something went wrong.' });
    expect(dialog().querySelector('[role="alert"]')?.textContent).toBe('Something went wrong.');
    expect(button('Preparing the picture').disabled).toBe(true);
  });
});
