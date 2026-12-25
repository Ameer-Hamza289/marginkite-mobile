import type { Settings } from '../api';
import { effectsOf, questionBeforeSaving } from '../effects';

const off = {
  autoBook: false,
  autoFulfillExternal: false,
  riskHold: true,
  notifyCustomer: false,
  confirmTag: 'cod-ok',
  lookbackDays: 21,
} as Settings;
const on = { ...off, autoBook: true };

it('says which orders are booked, also those with another tag that says confirmed', () => {
  expect(effectsOf(on)).toMatch(/last 21 days that are tagged cod-ok, or have any other tag/);
  expect(effectsOf(on)).not.toMatch(/likely to come back|customers/);
  expect(effectsOf({ ...on, riskHold: false })).toMatch(/likely to come back are booked too/);
});

it('says that customers are told, whichever of the two is on', () => {
  expect(effectsOf({ ...on, notifyCustomer: true })).toMatch(/customers are told/);
  const watching = { ...off, autoFulfillExternal: true, notifyCustomer: true };
  expect(effectsOf(watching)).toMatch(/customers are told/);
  expect(effectsOf({ ...off, notifyCustomer: true })).toBe('');
});

const title = (before: Settings, part: Partial<Settings>, needsApproval = false) =>
  questionBeforeSaving(before, { ...before, ...part }, needsApproval)?.title;

it.each<[Partial<Settings>]>([
  [{ confirmTag: 'cod' }],
  [{ lookbackDays: 60 }],
  [{ riskHold: false }],
  [{ notifyCustomer: true }],
])('asks before more is done than before: %j', (part) => {
  expect(title(on, part)).toBe('Save this?');
  // Nothing happens by itself while it is off.
  expect(title(off, part)).toBeUndefined();
});

it('does not ask when less is done', () => {
  expect(title(on, { autoBook: false })).toBeUndefined();
  expect(title(on, { lookbackDays: 7 })).toBeUndefined();
});

it('tells a store manager that switching on is only a request', () => {
  expect(title(off, { autoBook: true })).toBe('Switch this on?');
  expect(title(off, { autoBook: true }, true)).toBe('Ask for this?');
  expect(title(on, { riskHold: false }, true)).toBe('Ask for this?');
  // The tag is theirs to change, and counts right away.
  expect(title(on, { confirmTag: 'cod' }, true)).toBe('Save this?');
});

it('tells a store manager which part counts before anyone approves', () => {
  const after = { ...on, riskHold: false, confirmTag: 'cod' };
  const [atOnce, approved] = questionBeforeSaving(on, after, true)!.text.split('has to approve it');
  expect(atOnce).toMatch(/^Part of it counts right away:[^]*tagged cod,/);
  expect(atOnce).not.toMatch(/likely to come back/);
  expect(approved).toMatch(/likely to come back are booked too/);

  const watching = { ...off, autoFulfillExternal: true };
  const more = { ...watching, autoBook: true, notifyCustomer: true };
  expect(questionBeforeSaving(watching, more, true)!.text).toMatch(/^Part[^]*customers are told/);
});
