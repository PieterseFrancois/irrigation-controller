// SPDX-License-Identifier: MIT
import { Banner, BannerKind } from '@irrigation/components';
import { controller } from '../lib/controller';
import { Connection, store } from '../store';

/** The strips above every page header: offline first, then the override. */
export function GlobalBanners() {
  const offline = store.connection.value === Connection.Offline;
  const override = store.override.data.value?.active ?? false;
  if (!offline && !override) return null;
  return (
    <div>
      {offline ? (
        <Banner
          kind={BannerKind.Offline}
          message="Offline. Cannot reach the controller. Retrying."
        />
      ) : null}
      {override ? (
        <Banner
          kind={BannerKind.Override}
          message="Override on: both sources can run at once."
          action={{
            label: 'Clear',
            onClick: () => void controller.clearOverride().catch(console.error),
          }}
        />
      ) : null}
    </div>
  );
}
