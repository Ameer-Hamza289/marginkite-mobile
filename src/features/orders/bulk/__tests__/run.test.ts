import { type Run, stopped } from '../run';

const run = { orders: [], results: [], state: 'running' } as unknown as Run;

describe('stopping a run', () => {
  it('stops one that is running', () => {
    expect(stopped(run).state).toBe('stopping');
  });

  it('leaves one that has just ended as it is, or its results would never show', () => {
    expect(stopped({ ...run, state: 'over' }).state).toBe('over');
  });
});
