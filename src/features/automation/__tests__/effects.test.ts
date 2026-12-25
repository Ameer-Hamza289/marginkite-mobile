import type { Settings } from '../api';
import { effectsOf, questionBeforeSaving } from '../effects';

const off = {
  autoBook: false,
  autoFulfillExternal: false,
  riskHold: true,
  notifyCustomer: false,
  confirmTag: 'cod-ok',
  lookbackDays: 21,
  defaultCourier: '',
  courierChoice: 'suggest',
  courierRules: [],
} as unknown as Settings;
const on = { ...off, autoBook: true };
const postEx = [{ id: 'postex', name: 'PostEx' }];
const couriers = [...postEx, { id: 'tcs', name: 'TCS' }];

it('says which orders are booked, also those with another tag that says confirmed', () => {
  expect(effectsOf(on, couriers)).toMatch(
    /last 21 days that are tagged cod-ok, or have any other tag/,
  );
  expect(effectsOf(on, couriers)).not.toMatch(/likely to come back|customers/);
  expect(effectsOf({ ...on, riskHold: false }, couriers)).toMatch(
    /likely to come back are booked too/,
  );
});

it('names the usual courier, and how many orders one check books', () => {
  expect(effectsOf(on, couriers)).toMatch(/are booked with PostEx and fulfilled/);
  expect(effectsOf({ ...on, defaultCourier: 'tcs' }, couriers)).toMatch(/booked with TCS/);
  expect(effectsOf(on, couriers)).toMatch(/Up to 25 orders are booked in one check/);
  expect(effectsOf(on, [])).toMatch(/booked with your courier/);
});

it('says when a rule or the automatic choice may pick another courier', () => {
  const withRule = { ...on, courierRules: [{ when: 'city', value: 'Quetta', courier: 'tcs' }] };
  expect(effectsOf(withRule as Settings, couriers)).toMatch(
    /Your courier rules may book an order with another courier/,
  );
  expect(effectsOf({ ...on, courierChoice: 'auto' }, couriers)).toMatch(
    /The automatic choice of courier may book an order with another courier/,
  );
  expect(effectsOf(on, couriers)).not.toMatch(/another courier/);
  // With one courier there is no other to pick.
  expect(effectsOf({ ...on, courierChoice: 'auto' }, postEx)).not.toMatch(/another courier/);
});

it('says that customers are told, whichever of the two is on', () => {
  expect(effectsOf({ ...on, notifyCustomer: true }, couriers)).toMatch(
    /Customers are told by Shopify/,
  );
  const watching = { ...off, autoFulfillExternal: true, notifyCustomer: true };
  expect(effectsOf(watching, couriers)).toMatch(/Customers are told/);
  expect(effectsOf({ ...off, notifyCustomer: true }, couriers)).toBe('');
});

const title = (before: Settings, part: Partial<Settings>, needsApproval = false) =>
  questionBeforeSaving(before, { ...before, ...part }, { needsApproval, couriers })?.title;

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

const manager = { needsApproval: true, couriers };

it('tells a store manager which part counts before anyone approves', () => {
  const after = { ...on, riskHold: false, confirmTag: 'cod' };
  const [atOnce, approved] = questionBeforeSaving(on, after, manager)!.text.split(
    'has to approve it',
  );
  expect(atOnce).toMatch(/^Part of it counts right away:[^]*tagged cod,/);
  expect(atOnce).not.toMatch(/likely to come back/);
  expect(approved).toMatch(/likely to come back are booked too/);

  const watching = { ...off, autoFulfillExternal: true };
  const more = { ...watching, autoBook: true, notifyCustomer: true };
  expect(questionBeforeSaving(watching, more, manager)!.text).toMatch(
    /^Part[^]*Customers are told/,
  );
});
