import { readAmount } from '../amount';

const limit = { max: 200_000, inWords: 'Rs 200,000' };

describe('reading an amount', () => {
  it.each([
    ['500', 500],
    [' 1500.50 ', 1500.5],
    ['1,500', 1500],
    ['1,50,000', 150_000],
    ['200000.5', 200_000.5],
  ])('reads "%s"', (typed, amount) => {
    expect(readAmount(typed, limit)).toEqual({ amount });
  });

  it.each(['', '0', '-1', '1,50', '1.234', '1e3', 'Rs 5', '1,,000'])('refuses "%s"', (typed) => {
    expect(readAmount(typed, limit)).toEqual({ problem: 'Enter the amount the customer paid' });
  });

  it('refuses more than is unpaid', () => {
    expect(readAmount('200001', limit)).toEqual({ problem: 'Only Rs 200,000 is unpaid' });
  });
});
