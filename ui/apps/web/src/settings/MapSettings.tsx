// SPDX-License-Identifier: MIT
import { Camera, ChevronRight, Images, Pencil, SquareDashed } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import {
  Button,
  ButtonSize,
  ButtonVariant,
  ChoiceList,
  Dialog,
  Notice,
  NoticeTone,
  SettingsSection,
  Sheet,
} from '@irrigation/components';
import type { IconComponent } from '@irrigation/components';
import { controller } from '../lib/controller';
import { settingsPath } from '../lib/settingsRoute';
import { store } from '../store';
import { CropScreen } from './CropScreen';
import { placedCount } from './mapEdit';
import { placedSummary, replacePicture, type MapPicture } from './mapChanges';
import {
  BlankShape,
  MAX_SOURCE_BYTES,
  isAcceptedPicture,
  loadPicture,
  renderBlank,
  renderCrop,
} from './mapImage';

/** A device held in the hand, with a touch screen, has a camera the browser can open. A computer is taken not to. */
const hasCamera = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

const deps = () => ({ controller, siteMap: store.siteMap });

/**
 * Prepare a picture and send it. Returns what to tell the person if it failed. When it worked the
 * editor opens, because the zones may need a look on the new picture, and a first map needs them placed.
 */
async function sendPicture(make: () => Promise<MapPicture | null>): Promise<string | undefined> {
  try {
    const picture = await make();
    if (!picture) return 'This browser could not prepare the picture.';
    const failure = await replacePicture(deps(), picture);
    if (failure) return failure;
    window.location.hash = settingsPath.map;
    return undefined;
  } catch {
    return 'That picture could not be opened. Try a PNG or a JPG.';
  }
}

/** The Site map card on Settings: add a map, or replace it and edit where the zones sit. */
export function SiteMapCard() {
  const map = store.siteMap.data.value;
  const zones = store.zones.data.value;
  const online = store.online.value;
  const [confirming, setConfirming] = useState(false);
  const [choosing, setChoosing] = useState(false);
  /** The picture being cropped. The crop screen is the whole screen, so it is shown from here, not from the sheet. */
  const [cropping, setCropping] = useState<ImageBitmap | undefined>();
  const [cropBusy, setCropBusy] = useState(false);
  const [cropProblem, setCropProblem] = useState<string | undefined>();
  const total = zones?.length ?? 0;
  const placed = map && zones ? placedCount(zones, map.layout) : 0;

  return (
    <SettingsSection label="Site map">
      {/* On a narrow card the buttons share the row under the words. When the card is wide, the words
          stay on the left and the buttons go to the right, next to them. */}
      <div class="@container">
        <div class="flex flex-col gap-3 py-4 @md:flex-row @md:items-center @md:justify-between">
          {map?.present ? (
            <>
              <div>
                <p class="text-subheading">Site map uploaded</p>
                <p class="text-secondary text-text-muted">{placedSummary(total, placed)}</p>
              </div>
              <div class="grid grid-cols-2 gap-2 @md:shrink-0 @md:grid-cols-[auto_auto]">
                <Button
                  block
                  size={ButtonSize.Slim}
                  variant={ButtonVariant.Ghost}
                  disabled={!online}
                  onClick={() => setConfirming(true)}
                >
                  Replace image
                </Button>
                <Button
                  block
                  size={ButtonSize.Slim}
                  icon={Pencil}
                  onClick={() => (window.location.hash = settingsPath.map)}
                >
                  Edit layout
                </Button>
              </div>
            </>
          ) : (
            <>
              <div>
                <p class="text-subheading">No site map yet</p>
                <p class="text-secondary text-text-muted">
                  Show your zones on a picture of the garden, or on a plain background.
                </p>
              </div>
              <div class="grid @md:shrink-0 @md:grid-cols-[auto]">
                <Button
                  block
                  size={ButtonSize.Slim}
                  disabled={!map || !online}
                  onClick={() => setChoosing(true)}
                >
                  Add a site map
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Replace the site map?"
        actions={
          <>
            <Button
              block
              onClick={() => {
                setConfirming(false);
                setChoosing(true);
              }}
            >
              Choose a new picture
            </Button>
            <Button block variant={ButtonVariant.Ghost} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </>
        }
      >
        Your zones stay where they are on the new picture. Check each one afterwards, because the
        new picture may be a different size.
      </Dialog>
      <AddMapSheet
        open={choosing}
        replacing={map?.present === true}
        onClose={() => setChoosing(false)}
        onPicture={(picture) => {
          setCropProblem(undefined);
          setCropping(picture);
        }}
      />
      {cropping ? (
        <CropScreen
          picture={cropping}
          busy={cropBusy}
          problem={cropProblem}
          onCancel={() => {
            // Back to the choices, so another picture can be picked.
            cropping.close();
            setCropping(undefined);
            setChoosing(true);
          }}
          onUse={(rotation, crop) => {
            setCropBusy(true);
            setCropProblem(undefined);
            void sendPicture(() => renderCrop(cropping, rotation, crop)).then((failure) => {
              setCropBusy(false);
              if (failure) setCropProblem(failure);
              else {
                cropping.close();
                setCropping(undefined);
              }
            });
          }}
        />
      ) : null}
    </SettingsSection>
  );
}

enum View {
  Choose = 'Choose',
  Blank = 'Blank',
}

const BLANK_CHOICES = [
  { value: BlankShape.Square, label: 'Square', note: 'Fits a phone or a tablet' },
  { value: BlankShape.Portrait, label: 'Portrait', note: 'Taller than wide' },
  { value: BlankShape.Landscape, label: 'Landscape', note: 'Wider than tall' },
];

/** Where the picture comes from: the camera, a file, or a plain background to draw the zones on. */
function AddMapSheet({
  open,
  replacing,
  onClose,
  onPicture,
}: {
  open: boolean;
  replacing: boolean;
  onClose: () => void;
  onPicture: (picture: ImageBitmap) => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={replacing ? 'Replace the site map' : 'Add a site map'}
    >
      {open ? <AddMapForm onDone={onClose} onPicture={onPicture} /> : null}
    </Sheet>
  );
}

function AddMapForm({
  onDone,
  onPicture,
}: {
  onDone: () => void;
  onPicture: (picture: ImageBitmap) => void;
}) {
  const [view, setView] = useState<View>(View.Choose);
  const [blank, setBlank] = useState<BlankShape>(BlankShape.Square);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();

  /** Send a blank picture, then close if it worked. */
  async function send(make: () => Promise<MapPicture | null>): Promise<void> {
    setBusy(true);
    setProblem(undefined);
    const failure = await sendPicture(make);
    setBusy(false);
    if (failure) setProblem(failure);
    else onDone();
  }

  function onFile(event: Event): void {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!isAcceptedPicture(file)) {
      setProblem('That file is not a PNG or JPG picture.');
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setProblem('That picture is too large. Try a smaller one.');
      return;
    }
    setBusy(true);
    loadPicture(file)
      .then((picture) => {
        // The crop screen takes over the whole screen, so the sheet closes first.
        onPicture(picture);
        onDone();
      })
      .catch(() => setProblem('That picture could not be opened. Try a PNG or a JPG.'))
      .finally(() => setBusy(false));
  }

  if (view === View.Blank) {
    return (
      <div class="flex flex-col gap-4">
        <p class="text-body text-text-muted">
          Draw the zones on a plain background. You can switch to a photo later and the zones stay
          where they are.
        </p>
        <ChoiceList options={BLANK_CHOICES} value={blank} onChange={setBlank} label="Shape" />
        {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
        <div class="flex flex-col gap-2">
          <Button block disabled={busy} onClick={() => void send(() => renderBlank(blank))}>
            Use a blank map
          </Button>
          <Button
            block
            variant={ButtonVariant.Ghost}
            disabled={busy}
            onClick={() => {
              setProblem(undefined);
              setView(View.Choose);
            }}
          >
            Back
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div class="flex flex-col gap-4">
      <div class="divide-y divide-edge rounded-lg border border-edge bg-glass px-4">
        {/* A browser can only open the camera on a phone or tablet. On a computer the same row would just open the file chooser, so it is left out. */}
        {hasCamera() ? (
          <PictureRow icon={Camera} title="Take a photo" subtitle="Use the camera now">
            <input
              type="file"
              accept="image/png,image/jpeg"
              capture="environment"
              class="sr-only"
              aria-label="Take a photo"
              disabled={busy}
              onChange={onFile}
            />
          </PictureRow>
        ) : null}
        <PictureRow icon={Images} title="Choose a picture" subtitle="PNG or JPG from this device">
          <input
            type="file"
            accept="image/png,image/jpeg"
            class="sr-only"
            aria-label="Choose a picture"
            disabled={busy}
            onChange={onFile}
          />
        </PictureRow>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setProblem(undefined);
            setView(View.Blank);
          }}
          class="flex min-h-14 w-full cursor-pointer items-center gap-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
        >
          <RowBody
            icon={SquareDashed}
            title="Use a blank map"
            subtitle="Draw the zones on a plain background"
          />
        </button>
      </div>
      {busy ? (
        <Notice tone={NoticeTone.Info}>Preparing the picture. This takes a moment.</Notice>
      ) : null}
      {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
      <div class="rounded-lg bg-inset px-4 py-3">
        <p class="text-overline text-text-muted uppercase">Works best</p>
        <p class="mt-1 text-secondary">
          A photo taken from above, or a simple plan drawn on paper, with the whole garden in view.
          Square or upright fits a phone best. You can crop it next.
        </p>
      </div>
    </div>
  );
}

function RowBody({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: IconComponent;
  title: string;
  subtitle: string;
}) {
  return (
    <>
      <span class="flex size-10 shrink-0 items-center justify-center rounded-md bg-glass">
        <Icon size={20} aria-hidden />
      </span>
      <span class="min-w-0 flex-1">
        <span class="block text-subheading">{title}</span>
        <span class="block text-secondary text-text-muted">{subtitle}</span>
      </span>
      <ChevronRight size={18} aria-hidden class="shrink-0" />
    </>
  );
}

/**
 * A row that opens the device's own picture chooser. The file input sits inside the label, so a
 * tap anywhere on the row opens it, and the keyboard can reach it.
 */
function PictureRow({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: IconComponent;
  title: string;
  subtitle: string;
  children: ComponentChildren;
}) {
  return (
    <label class="flex min-h-14 w-full cursor-pointer items-center gap-3 py-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-text">
      <RowBody icon={icon} title={title} subtitle={subtitle} />
      {children}
    </label>
  );
}
