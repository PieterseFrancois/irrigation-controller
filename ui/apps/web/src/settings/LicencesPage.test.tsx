// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/controller', async () => {
  const { MockController } = await import('@irrigation/api');
  return { controller: new MockController({ now: () => 1_800_000_000 }) };
});

import { LicencesPage } from './LicencesPage';

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
});

const button = (text: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    b.textContent?.includes(text),
  );

describe('LicencesPage', () => {
  it('lists each component with its licence, and shows the full text of one on tap', async () => {
    await act(() => render(<LicencesPage />, host));
    await vi.waitFor(() => expect(host.textContent).toContain('Web server component'));
    expect(host.textContent).toContain('MIT');
    expect(host.textContent).toContain('Apache 2.0');

    await act(() => button('Network stack')?.click());
    const sheet = document.querySelector('dialog[open]') as HTMLElement;
    expect(sheet.textContent).toContain('Network stack');
    expect(sheet.textContent).toContain('Apache 2.0');
    expect(sheet.querySelector('pre')?.textContent).toContain('Licence: Apache 2.0');
  });
});
