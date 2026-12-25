import { summaryOf } from '../newOrder';

describe('the line beside the create button', () => {
  it('names a single problem in full', () => {
    expect(summaryOf({ phone: 'Enter a phone number' })).toBe(
      'Not created yet. To fix: Enter a phone number.',
    );
  });

  it('names how many and the first on the page, so the bar stays short', () => {
    expect(summaryOf({ name: "Enter the customer's name", lines: 'Add a product' })).toBe(
      'Not created yet. 2 things to fix, starting with: Add a product.',
    );
  });

  it('says nothing when nothing is wrong', () => {
    expect(summaryOf({})).toBeUndefined();
  });
});
