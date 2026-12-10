// SPDX-License-Identifier: MIT

export type HoldOptions = {
  /** How long the press must last. */
  durationMs: number;
  /** Called with 0 to 1 while holding, and with 0 when the hold ends. */
  onProgress: (fraction: number) => void;
  /** Called once, when the full time has passed. Letting go afterwards does nothing. */
  onComplete: () => void;
  /** How often progress is reported. Default 16 ms, about once a frame. */
  intervalMs?: number;
  /** Milliseconds clock. Inject in tests. */
  now?: () => number;
};

export type Hold = {
  start(): void;
  /** Letting go, moving away or pressing Escape. */
  cancel(): void;
  readonly holding: boolean;
};

/** The timing of a press and hold, apart from any screen, so it can be tested on its own. */
export function createHold({
  durationMs,
  onProgress,
  onComplete,
  intervalMs = 16,
  now = Date.now,
}: HoldOptions): Hold {
  let timer: ReturnType<typeof setInterval> | undefined;
  let startedAt = 0;

  function stop(): void {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    onProgress(0);
  }

  return {
    start() {
      if (timer !== undefined) return;
      startedAt = now();
      onProgress(0);
      timer = setInterval(() => {
        const fraction = Math.min(1, (now() - startedAt) / durationMs);
        if (fraction >= 1) {
          stop();
          onComplete();
        } else {
          onProgress(fraction);
        }
      }, intervalMs);
    },
    cancel() {
      if (timer !== undefined) stop();
    },
    get holding() {
      return timer !== undefined;
    },
  };
}
