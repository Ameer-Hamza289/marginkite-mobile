import { momentIn } from '@/shared/format';

import type { Approval, Automation, ChangedValue, Outcome, Settings } from './api';

const MINUTE = 60_000;

/** What a check did, or that there was nothing to do. */
export function outcomeText(outcome: Outcome): string {
  const { booked, fulfilled, review, held = 0, failed, error, skipped } = outcome;
  const parts = [
    [booked, 'booked'],
    [fulfilled, 'fulfilled'],
    [review, 'to look at'],
    [held, 'held for you'],
    [failed, 'failed'],
  ] as const;
  const done = parts.filter(([count]) => count > 0).map(([count, what]) => `${count} ${what}`);
  if (error) return [...done, 'then it stopped'].join(', ').replace(/^then it/, 'It');
  if (skipped) return 'Skipped, another check was going on';
  return done.join(', ') || 'Nothing to do';
}

type Next = Pick<Automation, 'running' | 'nextRun' | 'settings'>;

/** When the next check is. The server names no time yet just after it was switched on. */
export function nextCheckText({ running, nextRun, settings }: Next, timezone: string, now: Date) {
  if (running) return 'Running now';
  if (!nextRun) return `In about ${settings.autoIntervalMinutes} min`;
  const next = new Date(nextRun);
  return next <= now ? 'Any moment' : momentIn(timezone, next, now);
}

export const isOn = ({ autoBook, autoFulfillExternal }: Settings) =>
  autoBook || autoFulfillExternal;

export function valueText(value: ChangedValue): string {
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  return value === '' || value === null || value === undefined ? 'Empty' : String(value);
}

export const changeText = ({ label, from, to }: Approval['changes'][number]) =>
  `${label}: ${valueText(from)} → ${valueText(to)}`;

const WEEK = 7 * 24 * 60 * MINUTE;

/** What waits, and what was decided in the last week. */
export const recentApprovals = (approvals: Approval[], now: number) =>
  approvals.filter(
    ({ status, decidedAt, createdAt }) =>
      status === 'pending' || now - Date.parse(decidedAt ?? createdAt) < WEEK,
  );

export function statusText({ status, decidedBy }: Approval): string {
  if (status === 'pending') return 'Waiting for approval';
  if (status === 'approved') return `Approved${decidedBy ? ` by ${decidedBy}` : ''}`;
  // A newer request for the same setting closes the older one, without anyone deciding it.
  return decidedBy ? `Not approved by ${decidedBy}` : 'Replaced by a newer request';
}

/** For staff, who may see how the store works but not change it. */
export const ONLY_MANAGERS = 'Only the owner, an admin or a store manager can change this.';
