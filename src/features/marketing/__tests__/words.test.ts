import { backPerOne, isStopped, perOneSpent, times, timesSpoken } from '../words';

describe('what comes back of each 1 spent', () => {
  it.each([
    ['PKR', 'per Rs 1 spent', 'Rs 1.6'],
    ['USD', 'per $1 spent', '$1.6'],
  ])('is written in the store currency, to a tenth: %s', (currency, per, back) => {
    expect(perOneSpent(currency)).toBe(per);
    expect(backPerOne(1.56, currency)).toBe(back);
  });

  it('is read out in words, as the sign reads oddly', () => {
    expect(times(3.56)).toBe('3.6×');
    expect(timesSpoken(3.56)).toBe('3.6 times');
    expect(timesSpoken(null)).toBe('Not known');
  });
});

describe('whether a campaign still spends', () => {
  it.each([
    ['ACTIVE', false],
    ['WITH_ISSUES', false],
    ['IN_PROCESS', false],
    ['PAUSED', true],
    ['CAMPAIGN_PAUSED', true],
    ['ARCHIVED', true],
    ['DELETED', true],
    ['DISAPPROVED', true],
    ['PENDING_REVIEW', true],
    ['PENDING_BILLING_INFO', true],
  ])('%s stopped: %s', (status, stopped) => {
    expect(isStopped(status)).toBe(stopped);
  });
});
