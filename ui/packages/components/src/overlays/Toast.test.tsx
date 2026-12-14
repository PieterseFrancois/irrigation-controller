// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toast } from './Toast';

let host: HTMLElement;
beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  render(null, host);
  host.remove();
  vi.useRealTimers();
});

describe('Toast', () => {
  it('says what happened, and is announced', () => {
    act(() => render(<Toast message="Schedule saved" onDismiss={() => undefined} />, host));
    const toast = host.querySelector('[role="status"]');
    expect(toast?.textContent).toContain('Schedule saved');
    expect(host.querySelector('button')).toBeNull();
  });

  it('offers an action, which runs and then dismisses it', () => {
    const onAction = vi.fn();
    const onDismiss = vi.fn();
    act(() =>
      render(
        <Toast
          message="Greenhouse mist paused"
          actionLabel="Undo"
          onAction={onAction}
          onDismiss={onDismiss}
        />,
        host,
      ),
    );
    act(() => host.querySelector('button')?.click());
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('goes by itself after its time', () => {
    const onDismiss = vi.fn();
    act(() => render(<Toast message="x" durationMs={2000} onDismiss={onDismiss} />, host));
    vi.advanceTimersByTime(1999);
    expect(onDismiss).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
