// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/controller', async () => {
  const { MockController } = await import('@irrigation/api');
  return { controller: new MockController({ now: () => 1_800_000_000 }) };
});
vi.mock('../store', async () => {
  const { controller } = await import('../lib/controller');
  const { createStore } = await vi.importActual<typeof import('../store/store')>('../store/store');
  const store = createStore(controller, { wallClock: () => 1_800_000_000 });
  store.start();
  return { store };
});
// The canvas steps need a real browser, so they are stood in for here. They are tested on their own.
vi.mock('./mapImage', async () => {
  const actual = await vi.importActual<typeof import('./mapImage')>('./mapImage');
  return {
    ...actual,
    loadPicture: vi.fn(() => Promise.resolve({ width: 4000, height: 3000, close: vi.fn() })),
    drawPreview: vi.fn(),
    renderCrop: vi.fn(() => Promise.resolve({ blob: new Blob(['jpeg']), aspect: 4 / 3 })),
    renderBlank: vi.fn((shape: string) =>
      Promise.resolve({ blob: new Blob(['png']), aspect: shape === 'Portrait' ? 0.75 : 1 }),
    ),
  };
});

import { controller } from '../lib/controller';
import { store } from '../store';
import { SiteMapCard } from './MapSettings';
import { renderBlank } from './mapImage';

let host: HTMLElement;

beforeEach(async () => {
  host = document.createElement('div');
  document.body.append(host);
  await vi.waitFor(() => {
    expect(store.siteMap.data.value).toBeDefined();
    expect(store.zones.data.value).toBeDefined();
  });
  window.location.hash = '#/settings';
  touchDevice(false);
});
afterEach(() => {
  render(null, host);
  host.remove();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  vi.clearAllMocks();
});

/** Pretend to be a phone or tablet, which is where the camera row shows. */
const touchDevice = (on: boolean) => {
  window.matchMedia = ((query: string) => ({
    matches: on && query.includes('pointer: coarse'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
};
const show = () => act(() => render(<SiteMapCard />, host));
const tick = () => act(() => new Promise<void>((r) => setTimeout(r, 20)));
const button = (text: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );
const click = (el: Element | undefined) =>
  act(() => {
    el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
/** The one on top: a crop screen sits over the sheet that opened it. */
/** The crop screen, which covers the page and is not a dialog, so the tab bar stays in view. */
const crop = () => document.querySelector<HTMLElement>('[role="region"]');
const open = () => [...document.querySelectorAll<HTMLElement>('dialog[open]')].at(-1) ?? null;

async function chooseFile(label: string, file: File): Promise<void> {
  const input = open()!.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(() => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await tick();
}

describe('the Site map card with a map', () => {
  it('says how many zones are placed and offers to replace the picture or edit the layout', async () => {
    await show();
    const zones = store.zones.data.value!.length;
    const placed = store.siteMap.data.value!.layout.zones.length;
    expect(host.textContent).toContain('Site map uploaded');
    expect(host.textContent).toContain(`${placed} of ${zones} zones placed`);
    expect(button('Replace image', host)).toBeDefined();
    await click(button('Edit layout', host));
    expect(window.location.hash).toBe('#/settings/map');
  });
});

describe('replacing the picture', () => {
  it('asks first, and the zones stay where they are', async () => {
    await show();
    await click(button('Replace image', host));
    expect(open()?.textContent).toContain('Replace the site map?');
    expect(open()?.textContent).toContain('Your zones stay where they are');
    await click(button('Cancel', open()!));
    expect(open()).toBeNull();
  });

  it('offers the camera, a file and a blank map, and names only PNG and JPG', async () => {
    await show();
    await click(button('Replace image', host));
    await click(button('Choose a new picture', open()!));
    const sheet = open()!;
    expect(sheet.textContent).toContain('Replace the site map');
    // A computer has no camera row.
    expect(sheet.textContent).not.toContain('Take a photo');
    expect(sheet.textContent).toContain('PNG or JPG');
    expect(sheet.textContent).toContain('Use a blank map');
    expect(sheet.textContent).not.toMatch(/pdf/i);
    const accept = sheet
      .querySelector('input[aria-label="Choose a picture"]')
      ?.getAttribute('accept');
    expect(accept).toBe('image/png,image/jpeg');
  });

  it('offers the camera on a phone or tablet, and opens it rather than a file chooser', async () => {
    touchDevice(true);
    await show();
    await click(button('Replace image', host));
    await click(button('Choose a new picture', open()!));
    const sheet = open()!;
    expect(sheet.textContent).toContain('Take a photo');
    expect(sheet.querySelector('input[aria-label="Take a photo"]')?.getAttribute('capture')).toBe(
      'environment',
    );
  });

  it('sends a chosen picture and closes', async () => {
    await show();
    const before = store.siteMap.data.value!.rev;
    await click(button('Replace image', host));
    await click(button('Choose a new picture', open()!));
    await chooseFile('Choose a picture', new File(['x'], 'garden.jpg', { type: 'image/jpeg' }));
    // Nothing is sent until the crop is accepted.
    expect(crop()?.textContent).toContain('Crop the picture');
    // The sheet has closed, so the crop is the only thing on screen.
    expect(open()).toBeNull();
    expect(store.siteMap.data.value!.rev).toBe(before);
    await click(button('Use this picture', crop()!));
    await tick();
    expect(store.siteMap.data.value!.rev).toBeGreaterThan(before);
    // The new picture is wider than tall, so the layout follows its shape. The zones stay.
    expect(store.siteMap.data.value!.layout.aspect).toBeCloseTo(4 / 3, 6);
    expect(open()).toBeNull();
    // Straight to the editor, to check where the zones sit on the new picture.
    expect(window.location.hash).toBe('#/settings/map');
  });

  it('goes back to the choices when the crop is closed, and sends nothing', async () => {
    await show();
    const before = store.siteMap.data.value!.rev;
    await click(button('Replace image', host));
    await click(button('Choose a new picture', open()!));
    await chooseFile('Choose a picture', new File(['x'], 'garden.png', { type: 'image/png' }));
    await click(crop()!.querySelector('button[aria-label="Close"]') ?? undefined);
    expect(crop()).toBeNull();
    expect(open()?.textContent).toContain('Replace the site map');
    expect(store.siteMap.data.value!.rev).toBe(before);
  });

  it('refuses a file that is not a PNG or JPG', async () => {
    await show();
    const before = store.siteMap.data.value!.rev;
    await click(button('Replace image', host));
    await click(button('Choose a new picture', open()!));
    await chooseFile('Choose a picture', new File(['x'], 'plan.pdf', { type: 'application/pdf' }));
    expect(open()?.textContent).toContain('That file is not a PNG or JPG picture.');
    expect(store.siteMap.data.value!.rev).toBe(before);
  });

  it('accepts a picture the browser gives no type for, going by its name', async () => {
    touchDevice(true);
    await show();
    await click(button('Replace image', host));
    await click(button('Choose a new picture', open()!));
    await chooseFile('Take a photo', new File(['x'], 'IMG_1.JPEG', { type: '' }));
    expect(crop()?.textContent).toContain('Crop the picture');
  });

  it('goes to a blank map in the shape chosen, and keeps every zone', async () => {
    await show();
    const zonesBefore = store.siteMap.data.value!.layout.zones;
    await click(button('Replace image', host));
    await click(button('Choose a new picture', open()!));
    await click(button('Use a blank map', open()!));
    expect(open()?.textContent).toContain('Portrait');
    await click(open()!.querySelector('[role="radio"]:nth-child(2)') ?? undefined);
    await click(button('Use a blank map', open()!));
    await tick();
    expect(renderBlank).toHaveBeenCalledWith('Portrait');
    expect(store.siteMap.data.value!.layout.aspect).toBe(0.75);
    expect(store.siteMap.data.value!.layout.zones).toEqual(zonesBefore);
    expect(open()).toBeNull();
  });
});

describe('the Site map card with no map', () => {
  it('offers to add one, and a first picture makes the map present', async () => {
    await controller.deleteMapImage();
    await store.siteMap.refresh();
    await show();
    expect(host.textContent).toContain('No site map yet');
    expect(button('Replace image', host)).toBeUndefined();
    await click(button('Add a site map', host));
    expect(open()?.textContent).toContain('Add a site map');
    await click(button('Use a blank map', open()!));
    await click(button('Use a blank map', open()!));
    await tick();
    expect(store.siteMap.data.value!.present).toBe(true);
    await show();
    expect(host.textContent).toContain('Site map uploaded');
  });
});
