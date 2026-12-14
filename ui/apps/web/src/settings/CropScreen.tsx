// SPDX-License-Identifier: MIT
import { RotateCcw, RotateCw, X } from 'lucide-preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { Button, ButtonVariant, SegmentedSwitch } from '@irrigation/components';
import {
  CropShape,
  drawPreview,
  dragCropCorner,
  initialCrop,
  moveCrop,
  reshapeCrop,
  rotatedSize,
  shapeRatio,
  turnQuarter,
  type CropCorner,
  type Rect,
} from './mapImage';

const SHAPES = [
  { value: CropShape.Square, label: 'Square' },
  { value: CropShape.Portrait, label: 'Portrait' },
  { value: CropShape.Free, label: 'Free' },
];

const CORNERS: { corner: CropCorner; label: string; place: string }[] = [
  {
    corner: 'TopLeft',
    label: 'Top left corner',
    place: 'top-0 left-0 -translate-x-1/2 -translate-y-1/2',
  },
  {
    corner: 'TopRight',
    label: 'Top right corner',
    place: 'top-0 left-full -translate-x-1/2 -translate-y-1/2',
  },
  {
    corner: 'BottomRight',
    label: 'Bottom right corner',
    place: 'top-full left-full -translate-x-1/2 -translate-y-1/2',
  },
  {
    corner: 'BottomLeft',
    label: 'Bottom left corner',
    place: 'top-full left-0 -translate-x-1/2 -translate-y-1/2',
  },
];

/** Arrow keys move or resize by this fraction of the picture's shorter side, and ten times that with Shift. */
const KEY_STEP = 0.01;

/**
 * Choose which part of a picture becomes the site map. The picture is shown with a frame on it:
 * drag the frame to move it, drag a corner to resize it, switch its shape, or turn the picture. The
 * crop is in the picture's own pixels, so what is shown is exactly what is cut out.
 */
export function CropScreen({
  picture,
  busy,
  problem,
  onUse,
  onCancel,
}: {
  picture: ImageBitmap;
  busy: boolean;
  problem?: string;
  /** The turn (0, 90, 180 or 270 degrees) and the crop in the turned picture's pixels. */
  onUse: (rotation: number, crop: Rect) => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [rotation, setRotation] = useState(0);
  const [shape, setShape] = useState(CropShape.Square);
  const size = rotatedSize({ width: picture.width, height: picture.height }, rotation);
  const [crop, setCrop] = useState<Rect>(() => initialCrop(size, CropShape.Square));
  const drag = useRef<{
    kind: 'move' | CropCorner;
    startX: number;
    startY: number;
    from: Rect;
  } | null>(null);

  useEffect(() => {
    if (canvas.current) drawPreview(canvas.current, picture, rotation);
  }, [picture, rotation]);

  function turn(delta: 90 | -90): void {
    const next = turnQuarter(rotation, delta);
    setRotation(next);
    // The frame is picked again for the turned picture, because the old one no longer fits it.
    setCrop(
      initialCrop(rotatedSize({ width: picture.width, height: picture.height }, next), shape),
    );
  }

  function chooseShape(next: CropShape): void {
    setShape(next);
    setCrop(reshapeCrop(crop, size, next));
  }

  /** A pointer position in the picture's own pixels. */
  function toPicture(event: PointerEvent): { x: number; y: number } {
    const rect = stage.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: ((event.clientX - rect.left) / rect.width) * size.width,
      y: ((event.clientY - rect.top) / rect.height) * size.height,
    };
  }

  function start(kind: 'move' | CropCorner, event: PointerEvent): void {
    event.stopPropagation();
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    const p = toPicture(event);
    drag.current = { kind, startX: p.x, startY: p.y, from: crop };
  }

  function move(event: PointerEvent): void {
    const d = drag.current;
    if (!d) return;
    const p = toPicture(event);
    setCrop(
      d.kind === 'move'
        ? moveCrop(d.from, p.x - d.startX, p.y - d.startY, size)
        : dragCropCorner(d.from, d.kind, p, size, shape),
    );
  }

  const end = () => {
    drag.current = null;
  };

  function keyStep(event: KeyboardEvent): { dx: number; dy: number } | undefined {
    const step = Math.min(size.width, size.height) * KEY_STEP * (event.shiftKey ? 10 : 1);
    switch (event.key) {
      case 'ArrowLeft':
        return { dx: -step, dy: 0 };
      case 'ArrowRight':
        return { dx: step, dy: 0 };
      case 'ArrowUp':
        return { dx: 0, dy: -step };
      case 'ArrowDown':
        return { dx: 0, dy: step };
      default:
        return undefined;
    }
  }

  function onBodyKey(event: KeyboardEvent): void {
    const s = keyStep(event);
    if (!s) return;
    event.preventDefault();
    setCrop(moveCrop(crop, s.dx, s.dy, size));
  }

  function onCornerKey(corner: CropCorner, event: KeyboardEvent): void {
    const s = keyStep(event);
    if (!s) return;
    event.preventDefault();
    event.stopPropagation();
    // An arrow key grows or shrinks the frame along its own direction, from the opposite corner.
    const right = corner === 'TopRight' || corner === 'BottomRight';
    const bottom = corner === 'BottomLeft' || corner === 'BottomRight';
    let width = crop.width + (right ? s.dx : -s.dx);
    let height = crop.height + (bottom ? s.dy : -s.dy);
    const ratio = shapeRatio(shape);
    if (ratio !== undefined) {
      if (s.dx !== 0) height = width / ratio;
      else width = height * ratio;
    }
    const anchorX = right ? crop.x : crop.x + crop.width;
    const anchorY = bottom ? crop.y : crop.y + crop.height;
    const target = {
      x: right ? anchorX + width : anchorX - width,
      y: bottom ? anchorY + height : anchorY - height,
    };
    setCrop(dragCropCorner(crop, corner, target, size, shape));
  }

  const percent = (n: number, of: number) => `${(n / of) * 100}%`;

  return (
    // Over the page, above the tab bar and not over it, as the map editor is.
    <section
      role="region"
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onCancel();
      }}
      class="fixed inset-x-0 top-0 bottom-[calc(69px+env(safe-area-inset-bottom))] z-40 flex flex-col bg-page p-4 text-text md:p-6"
    >
      {/* The same centred column the pages use, so the controls do not stretch across a desktop screen. */}
      <div class="mx-auto flex min-h-0 w-full max-w-[720px] flex-1 flex-col">
        <div class="mb-3 flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            class="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-edge hover:bg-glass focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            <X size={18} aria-hidden />
          </button>
          <h2 id={titleId} class="text-heading">
            Crop the picture
          </h2>
        </div>

        {/* The dark card the picture sits in, the same as on the map editor. It takes the room that is left. */}
        <div class="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-edge bg-inset p-2 [container-type:size]">
          <div
            ref={stage}
            class="relative inline-block max-h-full max-w-full touch-none select-none"
          >
            <canvas
              ref={canvas}
              role="img"
              aria-label="The picture to crop"
              class="block max-h-[100cqh] max-w-[100cqw] rounded-lg"
            />
            {/* Everything outside the frame is dimmed by the frame's own shadow, clipped to the picture. */}
            <div
              aria-hidden
              class="pointer-events-none absolute inset-0 overflow-hidden rounded-lg"
            >
              <div
                class="absolute shadow-[0_0_0_9999px_rgb(0_0_0/0.5)]"
                style={{
                  left: percent(crop.x, size.width),
                  top: percent(crop.y, size.height),
                  width: percent(crop.width, size.width),
                  height: percent(crop.height, size.height),
                }}
              />
            </div>
            <div
              role="group"
              tabIndex={0}
              aria-label="Crop frame. Use the arrow keys to move it."
              onPointerDown={(e) => start('move', e)}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              onKeyDown={onBodyKey}
              class="absolute cursor-move border-2 border-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
              style={{
                left: percent(crop.x, size.width),
                top: percent(crop.y, size.height),
                width: percent(crop.width, size.width),
                height: percent(crop.height, size.height),
              }}
            >
              {CORNERS.map(({ corner, label, place }) => (
                <button
                  key={corner}
                  type="button"
                  aria-label={label}
                  onPointerDown={(e) => start(corner, e)}
                  onPointerMove={move}
                  onPointerUp={end}
                  onPointerCancel={end}
                  onKeyDown={(e) => onCornerKey(corner, e)}
                  class={`absolute ${place} flex size-11 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-text`}
                >
                  <span class="size-5 rounded-sm border-2 border-ink bg-text" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div class="mt-3 flex flex-col gap-3">
          <SegmentedSwitch
            options={SHAPES}
            value={shape}
            onChange={chooseShape}
            label="Crop shape"
            fill
          />
          <p class="text-secondary text-text-muted">
            Drag the corners so the whole garden is inside the frame.
          </p>
          <div class="grid grid-cols-2 gap-2">
            <Button variant={ButtonVariant.Ghost} icon={RotateCcw} onClick={() => turn(-90)}>
              Rotate left
            </Button>
            <Button variant={ButtonVariant.Ghost} icon={RotateCw} onClick={() => turn(90)}>
              Rotate right
            </Button>
          </div>
          {problem ? (
            <p role="alert" class="text-secondary text-error">
              {problem}
            </p>
          ) : null}
          <Button block disabled={busy} onClick={() => onUse(rotation, crop)}>
            {busy ? 'Preparing the picture' : 'Use this picture'}
          </Button>
        </div>
      </div>
    </section>
  );
}
