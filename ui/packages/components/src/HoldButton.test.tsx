// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HoldButton, HoldTone } from './HoldButton';

let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
});

const show = (tone?: HoldTone) =>
  act(() =>
    render(
      <HoldButton
        label="Hold to stop"
        tone={tone}
        durationMs={5000}
        onComplete={vi.fn()}
        alternative={{ label: 'Stop', onActivate: vi.fn() }}
      />,
      host,
    ),
  );
const main = () => host.querySelector<HTMLButtonElement>('button[aria-describedby]')!;

describe('HoldButton', () => {
  it('says how long to hold', async () => {
    await show();
    expect(host.textContent).toContain('Press and hold for 5 seconds');
  });

  it('is amber at rest when asked, and can say something other than how long to hold', async () => {
    await act(() =>
      render(
        <HoldButton
          label="Hold"
          tone={HoldTone.Amber}
          hint="Temporary."
          onComplete={vi.fn()}
          alternative={{ label: 'Go', onActivate: vi.fn() }}
        />,
        host,
      ),
    );
    expect(main().className).toContain('border-warning');
    expect(main().className).toContain('text-warning');
    expect(host.textContent).toContain('Temporary.');
    expect(host.textContent).not.toContain('Press and hold');
  });

  it('is neutral by default and red when it is for a change that cannot be undone', async () => {
    await show();
    expect(main().className).toContain('border-edge');
    expect(main().className).not.toContain('text-error');
    await show(HoldTone.Danger);
    expect(main().className).toContain('border-error');
    expect(main().className).toContain('text-error');
  });
});
