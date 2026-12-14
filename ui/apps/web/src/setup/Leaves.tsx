// SPDX-License-Identifier: MIT

/** One leaf: an outline with a line down its middle, drawn faintly. */
function Leaf({ class: className }: { class: string }) {
  return (
    <svg
      viewBox="0 0 200 140"
      fill="none"
      aria-hidden
      class={`pointer-events-none absolute text-text opacity-[0.07] ${className}`}
    >
      <path
        d="M8 132 C 20 48, 90 6, 192 8 C 188 80, 130 134, 8 132 Z"
        stroke="currentColor"
        stroke-width="2"
      />
      <path d="M8 132 L 192 8" stroke="currentColor" stroke-width="2" />
    </svg>
  );
}

/** The faint leaves behind the setup pages, a little of the garden before there is any of it. */
export function Leaves() {
  return (
    <>
      <Leaf class="-top-4 -right-10 w-56 rotate-12 md:w-80" />
      <Leaf class="top-1/3 -right-16 w-32 rotate-[75deg]" />
      <Leaf class="bottom-24 -left-10 w-48 -rotate-[20deg] md:w-72" />
      <Leaf class="-bottom-6 left-24 hidden w-44 rotate-[25deg] md:block" />
    </>
  );
}
