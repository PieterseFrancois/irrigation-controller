// SPDX-License-Identifier: MIT
import { Notice, NoticeTone } from '@irrigation/components';
import { controller } from '../../lib/controller';
import { store } from '../../store';
import { alertTone, bypassMessage, canClearFault, secondsLeft } from './bannerModel';

/**
 * What the Dashboard must say above its zones: an armed bypass with a countdown, and every active
 * controller alert. Alerts and the bypass come from the controller, so these appear and clear on
 * their own.
 */
export function DashboardNotices() {
  const bypass = store.bypass.data.value;
  const alerts = store.alerts.data.value ?? [];
  const bypassSource =
    bypass?.armed && bypass.sourceId !== undefined
      ? store.sourcesById.value.get(bypass.sourceId)
      : undefined;

  if (!bypassSource && alerts.length === 0) return null;
  return (
    <div class="mb-3 flex flex-col gap-3">
      {bypass?.armed && bypassSource ? (
        <Notice
          tone={NoticeTone.Warning}
          action={{
            label: 'Cancel',
            onClick: () => void controller.cancelBypass().catch(console.error),
          }}
        >
          {bypassMessage(bypassSource.name, secondsLeft(bypass.expiresAt ?? 0, store.nowSec.value))}
        </Notice>
      ) : null}
      {alerts.map((alert) => (
        <Notice
          key={alert.id}
          tone={alertTone(alert)}
          action={
            canClearFault(alert)
              ? {
                  label: 'Clear fault',
                  onClick: () => void controller.clearFault().catch(console.error),
                }
              : undefined
          }
        >
          {alert.message}
        </Notice>
      ))}
    </div>
  );
}
