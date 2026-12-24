import { readTrackingNumber } from '../trackingNumber';

describe('reading a tracking number', () => {
  it.each([
    ['LE123456789PK', 'LE123456789PK'],
    [' 77-0012 \n', '77-0012'],
    ['KHI/12.345_6', 'KHI/12.345_6'],
    ['1Z 999 AA1 01', '1Z 999 AA1 01'],
  ])('reads "%s"', (typed, tracking) => {
    expect(readTrackingNumber(typed)).toEqual({ tracking });
  });

  it.each(['', '   ', 'Leopards', 'https://courier.pk/track/123', '12', '1'.repeat(41)])(
    'refuses "%s"',
    (typed) => {
      expect(readTrackingNumber(typed)).toEqual({
        problem: 'Enter the tracking number on the label',
      });
    },
  );
});
