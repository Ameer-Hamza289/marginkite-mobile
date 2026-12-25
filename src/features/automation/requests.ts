import type { Approval, Settings } from './api';

const waiting = (approvals: Approval[]) => approvals.filter(({ status }) => status === 'pending');

/** The settings as they are once a request is approved. */
export const afterApproval = (settings: Settings, { changes }: Approval): Settings => ({
  ...settings,
  ...Object.fromEntries(changes.map(({ key, to }) => [key, to])),
});

/** What a request changes, compared with how it is now: someone may have changed it since it was asked. */
export const changesNow = (settings: Settings, { status, changes }: Approval) => {
  if (status !== 'pending') return changes;
  const now = settings as Record<string, unknown>;
  return changes.map((change) => ({
    ...change,
    from: (now[change.key] ?? change.from) as typeof change.from,
  }));
};

/** Everything a store manager still waits for. */
export const waitingChanges = (settings: Settings, approvals: Approval[]) =>
  waiting(approvals).flatMap((approval) => changesNow(settings, approval));

/**
 * The server drops an older request as soon as a newer one shares a setting with it. What else was in the
 * older one is asked for again, so that it is not lost.
 */
export function withStillWaiting(
  changes: Partial<Settings>,
  approvals: Approval[],
): Partial<Settings> {
  const replaced = waiting(approvals).filter((one) =>
    one.changes.some(({ key }) => key in changes),
  );
  const asked = replaced.flatMap((one) => one.changes.map(({ key, to }) => [key, to]));
  return { ...Object.fromEntries(asked), ...changes };
}
