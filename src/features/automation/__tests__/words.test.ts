import type { Approval } from '../api';
import { changeText, outcomeText, recentApprovals, statusText, untilText } from '../words';

const nothing = { booked: 0, fulfilled: 0, review: 0, failed: 0 };
const now = Date.parse('2026-01-15T09:00:00Z');
const approval = (part: Partial<Approval>): Approval => ({
  id: 'a1',
  status: 'pending',
  createdAt: '2026-01-15T08:00:00Z',
  decidedAt: null,
  by: 'Bilal',
  decidedBy: null,
  changes: [],
  ...part,
});

it('says what a check did', () => {
  expect(outcomeText(nothing)).toBe('Nothing to do');
  expect(outcomeText({ booked: 2, fulfilled: 1, review: 3, held: 4, failed: 5 })).toBe(
    '2 booked, 1 fulfilled, 3 to look at, 4 held for a call, 5 failed',
  );
});

it('says when the next check is', () => {
  expect(untilText('2026-01-15T09:04:00Z', now)).toBe('In 4 min');
  expect(untilText('2026-01-15T08:59:00Z', now)).toBe('Any moment');
});

it.each([
  [{ from: false, to: true }, 'Auto-booking: Off → On'],
  [{ from: '', to: 'a@b.pk' }, 'Auto-booking: Empty → a@b.pk'],
  [{ from: 'x', to: null }, 'Auto-booking: x → Empty'],
])('says what would change: %j', (values, text) => {
  expect(changeText({ key: 'k', label: 'Auto-booking', ...values })).toBe(text);
});

it('keeps what waits however old, and what was decided in the last week', () => {
  const old = '2026-01-01T09:00:00Z';
  const kept = recentApprovals(
    [
      approval({ id: 'waits', createdAt: old }),
      approval({
        id: 'just now',
        status: 'approved',
        createdAt: old,
        decidedAt: '2026-01-14T09:00:00Z',
      }),
      approval({ id: 'long ago', status: 'rejected', createdAt: old, decidedAt: old }),
    ],
    now,
  );
  expect(kept.map(({ id }) => id)).toEqual(['waits', 'just now']);
});

it.each<[Partial<Approval>, string]>([
  [{}, 'Waiting for approval'],
  [{ status: 'approved', decidedBy: 'Sana' }, 'Approved by Sana'],
  [{ status: 'rejected', decidedBy: 'Sana' }, 'Not approved by Sana'],
  [{ status: 'rejected' }, 'Replaced by a newer request'],
])('says how a request stands: %j', (part, text) => {
  expect(statusText(approval(part))).toBe(text);
});
