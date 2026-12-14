// SPDX-License-Identifier: MIT

/** Wi-Fi bars: up to four, the strong ones solid. A word beside them says the same, so colour never carries it alone. */
export function SignalBars({ bars }: { bars: number }) {
  return (
    <span aria-hidden class="inline-flex items-end gap-0.5">
      {[1, 2, 3, 4].map((n) => (
        <span
          key={n}
          style={{ height: `${n * 4 + 2}px` }}
          class={`w-1 rounded-sm ${n <= bars ? 'bg-text' : 'bg-edge'}`}
        />
      ))}
    </span>
  );
}
