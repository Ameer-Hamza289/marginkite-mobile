import { amountIn } from '../amount';
import { dayIn, fullDayIn, isKnownTimezone, momentIn, money, timeIn } from '@/shared/format';

describe('money', () => {
  it.each([
    [0, 'PKR', 'Rs 0'],
    [1234.6, 'PKR', 'Rs 1,235'],
    [-500, 'PKR', 'Rs -500'],
    [1234, 'USD', '$1,234'],
    [12.5, 'USD', '$12.50'],
    [-12.5, 'USD', '-$12.50'],
  ])('shows %s %s as "%s", like the web dashboard', (amount, currency, text) => {
    expect(money(amount, currency)).toBe(text);
  });
});

describe("the store's clock", () => {
  // 20:30 UTC is already tomorrow in Karachi and still today in New York.
  const instant = new Date('2026-03-31T20:30:00Z');

  it.each([
    ['Asia/Karachi', '2026-04-01'],
    ['America/New_York', '2026-03-31'],
  ])('takes the day from %s, not from the phone', (timezone, day) => {
    expect(dayIn(timezone, instant)).toBe(day);
  });

  it.each([
    ['Asia/Karachi', 'Wednesday, April 1'],
    ['America/New_York', 'Tuesday, March 31'],
  ])('names the day in full as it is in %s', (timezone, day) => {
    expect(fullDayIn(timezone, instant)).toBe(day);
  });

  it("gives the time of day in the store's zone", () => {
    expect(timeIn('Asia/Karachi', instant)).toMatch(/^1:30\sAM$/);
  });
});

describe('when something was loaded', () => {
  const now = new Date('2026-03-31T09:00:00Z');

  it('gives only the time for today', () => {
    expect(momentIn('Asia/Karachi', new Date('2026-03-31T08:30:00Z'), now)).toMatch(/^1:30\sPM$/);
  });

  it('adds the date for another day', () => {
    expect(momentIn('Asia/Karachi', new Date('2026-03-29T08:30:00Z'), now)).toMatch(/^Mar 29, /);
  });

  it.each([
    ['Asia/Karachi', true],
    ['Mars/Olympus', false],
  ])('knows whether %s is a time zone', (timezone, known) => {
    expect(isKnownTimezone(timezone)).toBe(known);
  });
});

describe('amountIn', () => {
  it.each([
    ['46200', 46200],
    ['46,200.50', 46200.5],
    ['1,50', undefined],
  ])('reads %s as %s where a point starts the cents', (typed, amount) => {
    expect(amountIn(typed, false)).toBe(amount);
  });

  it.each([
    ['46200,50', 46200.5],
    ['46200.50', 46200.5],
    ['1,500', undefined],
  ])('reads %s as %s where a comma starts the cents', (typed, amount) => {
    expect(amountIn(typed, true)).toBe(amount);
  });
});
