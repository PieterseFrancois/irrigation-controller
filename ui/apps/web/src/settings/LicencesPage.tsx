// SPDX-License-Identifier: MIT
import { useEffect, useState } from 'preact/hooks';
import type { Licence } from '@irrigation/api';
import { Notice, NoticeTone, SettingsRow, SettingsSection, Sheet } from '@irrigation/components';
import { controller } from '../lib/controller';
import { describeError } from './model';

/** The open source components inside the controller and this app, with their licences. */
export function LicencesPage() {
  const [licences, setLicences] = useState<Licence[] | undefined>();
  const [problem, setProblem] = useState<string | undefined>();
  const [open, setOpen] = useState<Licence | undefined>();

  useEffect(() => {
    controller.licences().then(setLicences, (error) => setProblem(describeError(error)));
  }, []);

  return (
    <>
      <p class="mb-4 text-body text-text-muted">
        The software on the controller and in this app uses these open source components.
      </p>
      {problem ? <Notice tone={NoticeTone.Error}>{problem}</Notice> : null}
      {licences ? (
        <SettingsSection label="Components">
          {licences.map((l) => (
            <SettingsRow key={l.name} title={l.name} value={l.licence} onClick={() => setOpen(l)} />
          ))}
        </SettingsSection>
      ) : null}
      <Sheet
        open={open !== undefined}
        onClose={() => setOpen(undefined)}
        title={open?.name ?? ''}
        subtitle={open?.licence}
      >
        <pre class="max-h-[55vh] overflow-y-auto font-[inherit] text-secondary break-words whitespace-pre-wrap">
          {open?.text}
        </pre>
      </Sheet>
    </>
  );
}
