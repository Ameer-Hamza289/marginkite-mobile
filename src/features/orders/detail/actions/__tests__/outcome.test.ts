import { apiError } from '@/shared/api/errors';

import { outcomeOfFailure } from '../outcome';

describe('a failed change', () => {
  it('does not say to try again shortly while it says to check the order first', () => {
    const outcome = outcomeOfFailure(apiError('server', undefined, 500));

    expect(outcome.result).toBe('check');
    expect(outcome.text).not.toContain('Try again shortly');
    expect(outcome.text).toContain('check the order before you try again');
  });

  it("keeps the server's plain reason", () => {
    const outcome = outcomeOfFailure(apiError('server', 'PostEx refused to cancel PX-1', 500));

    expect(outcome.text).toMatch(/^PostEx refused to cancel PX-1\. It may still/);
  });
});
