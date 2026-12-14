// @vitest-environment happy-dom
// SPDX-License-Identifier: MIT
import { render } from 'preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SourceSlider, type SourceChoice } from './SourceSlider';

const choices: [SourceChoice, SourceChoice] = [
  { id: 1, name: 'Mains', colour: '#9dd3ff', icon: 'Droplet', detail: 'Valve closed' },
  { id: 2, name: 'Recycled', colour: '#d4f26b', icon: 'CloudRain', detail: 'Valve closed' },
];

let host: HTMLElement;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  // A layout engine would give the track a width. Here it is 300 px.
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, value: 300 });
});

afterEach(() => {
  render(null, host);
  host.remove();
  vi.useRealTimers();
});

function pointer(type: string, x: number): PointerEvent {
  return new PointerEvent(type, { clientX: x, pointerId: 1, bubbles: true });
}

const sides = () => [...host.querySelectorAll<HTMLElement>('[role="radio"]')];
const thumb = () => host.querySelector<HTMLElement>('span.rounded-full')!;

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const glows = () => [...host.querySelectorAll<HTMLElement>('span.transition-opacity')];

describe('SourceSlider', () => {
  it('shows the other source on the thumb past halfway, but keeps the glow until it latches', async () => {
    const onChange = vi.fn();
    render(<SourceSlider choices={choices} value={1} onChange={onChange} />, host);
    expect(thumb().innerHTML).toContain('droplet');
    expect(glows().map((g) => g.style.opacity)).toEqual(['1', '0']);

    thumb().dispatchEvent(pointer('pointerdown', 20));
    thumb().dispatchEvent(pointer('pointermove', 100)); // before halfway
    await tick();
    expect(thumb().innerHTML).toContain('droplet');

    thumb().dispatchEvent(pointer('pointermove', 250)); // past halfway
    await tick();
    expect(thumb().innerHTML).toContain('cloud-rain');
    expect(glows().map((g) => g.style.opacity)).toEqual(['1', '0']); // glow not yet changed
    expect(onChange).not.toHaveBeenCalled();

    thumb().dispatchEvent(pointer('pointerup', 250)); // latches
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('goes back to the first source on the thumb when dragged back before letting go', async () => {
    render(<SourceSlider choices={choices} value={1} onChange={vi.fn()} />, host);
    thumb().dispatchEvent(pointer('pointerdown', 20));
    thumb().dispatchEvent(pointer('pointermove', 250));
    await tick();
    thumb().dispatchEvent(pointer('pointermove', 60));
    await tick();
    expect(thumb().innerHTML).toContain('droplet');
  });

  it('switches when the other side is tapped', () => {
    const onChange = vi.fn();
    render(<SourceSlider choices={choices} value={1} onChange={onChange} />, host);
    sides()[1]!.dispatchEvent(pointer('pointerdown', 250));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('switches when the thumb is dragged past halfway and let go', () => {
    const onChange = vi.fn();
    render(<SourceSlider choices={choices} value={1} onChange={onChange} />, host);
    thumb().dispatchEvent(pointer('pointerdown', 20));
    thumb().dispatchEvent(pointer('pointermove', 150));
    thumb().dispatchEvent(pointer('pointermove', 280));
    thumb().dispatchEvent(pointer('pointerup', 280));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('springs back when the thumb is let go before halfway', () => {
    const onChange = vi.fn();
    render(<SourceSlider choices={choices} value={1} onChange={onChange} />, host);
    thumb().dispatchEvent(pointer('pointerdown', 20));
    thumb().dispatchEvent(pointer('pointermove', 80));
    thumb().dispatchEvent(pointer('pointerup', 80));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('needs the full hold for a locked source, by tapping its side', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<SourceSlider choices={choices} value={1} onChange={onChange} locked={[2]} />, host);
    sides()[1]!.dispatchEvent(pointer('pointerdown', 250));
    vi.advanceTimersByTime(2900);
    expect(onChange).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it('fills the locked side like a progress bar while it is held', async () => {
    vi.useFakeTimers();
    render(<SourceSlider choices={choices} value={1} onChange={vi.fn()} locked={[2]} />, host);
    const fill = () => host.querySelector<HTMLElement>('span.bg-warning\\/70');
    expect(fill()).toBeNull();

    sides()[1]!.dispatchEvent(pointer('pointerdown', 250));
    await vi.advanceTimersByTimeAsync(1500);
    expect(parseFloat(fill()!.style.width)).toBeGreaterThan(45);
    expect(parseFloat(fill()!.style.width)).toBeLessThan(55);
    expect(host.textContent).toContain('Keep holding');

    await vi.advanceTimersByTimeAsync(1000);
    expect(parseFloat(fill()!.style.width)).toBeGreaterThan(75);

    sides()[1]!.dispatchEvent(pointer('pointerup', 250)); // let go early: the bar goes away
    await vi.advanceTimersByTimeAsync(10);
    expect(fill()).toBeNull();
    expect(host.textContent).not.toContain('Keep holding');
  });

  it('cancels the hold when let go early', () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<SourceSlider choices={choices} value={1} onChange={onChange} locked={[2]} />, host);
    sides()[1]!.dispatchEvent(pointer('pointerdown', 250));
    vi.advanceTimersByTime(1500);
    sides()[1]!.dispatchEvent(pointer('pointerup', 250));
    vi.advanceTimersByTime(5000);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('stops the thumb at the edge of a locked area, like a wall', async () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<SourceSlider choices={choices} value={1} onChange={onChange} locked={[2]} />, host);
    thumb().dispatchEvent(pointer('pointerdown', 20));
    thumb().dispatchEvent(pointer('pointermove', 290));
    await vi.advanceTimersByTimeAsync(10);
    // The track is 300 px and the thumb 48 px, so the thumb's left edge stops at 150 - 48 = 102 px.
    expect(thumb().style.left).toBe('102px');
    vi.advanceTimersByTime(5000); // dragging against the wall never starts the hold
    thumb().dispatchEvent(pointer('pointerup', 290));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows the lock and the warning only on the locked side', () => {
    render(<SourceSlider choices={choices} value={1} onChange={vi.fn()} locked={[2]} />, host);
    expect(sides()[1]!.innerHTML).toContain('lock');
    expect(sides()[0]!.innerHTML).not.toContain('lock');
    expect(host.textContent).toContain('Not allowed on this zone');
    expect(host.textContent).toContain('Hold 3 s to allow once');
  });

  it('keeps the source icon but turns the thumb the warning colour when bypassed', () => {
    render(
      <SourceSlider
        choices={choices}
        value={2}
        onChange={vi.fn()}
        bypassed
        unlockedNote="Bypass on, one start only"
      />,
      host,
    );
    expect(thumb().innerHTML).toContain('cloud-rain');
    expect(thumb().getAttribute('style')).toContain('--color-warning');
    expect(host.textContent).toContain('Bypass on, one start only');
  });

  it('lets the thumb go back from a bypassed source to the allowed one', () => {
    const onChange = vi.fn();
    render(<SourceSlider choices={choices} value={2} onChange={onChange} />, host);
    thumb().dispatchEvent(pointer('pointerdown', 280));
    thumb().dispatchEvent(pointer('pointermove', 20));
    thumb().dispatchEvent(pointer('pointerup', 20));
    expect(onChange).toHaveBeenCalledWith(1);
  });
});
