import { inStage, matches, stageName, stageTone } from '../rules';

const row = {
  name: '#1042',
  customer: 'Ayesha Khan',
  city: 'Lahore',
  phone: '+92 300 1234567',
  items: '1× Pearl Watch',
  tracking: 'PX-889',
  px: { status: 'Delivery Under Review' },
  stage: 'in_transit',
  flags: [],
  followup: null,
};

describe('which tab an order is on', () => {
  it.each([
    ['all', row, true],
    ['in_transit', row, true],
    ['to_book', row, false],
    ['flagged', row, false],
    ['flagged', { ...row, flags: [{}] }, true],
    ['followup', row, false],
    ['followup', { ...row, followup: {} }, true],
  ] as const)('%s', (stage, order, expected) => {
    expect(inStage(order, stage)).toBe(expected);
  });
});

describe('search', () => {
  it.each(['1042', '#1042', 'ayesha', ' LAHORE ', 'watch', 'px-889', 'under review'])(
    'finds "%s"',
    (term) => {
      expect(matches(row, term)).toBe(true);
    },
  );

  // The same number is written many ways.
  it.each([
    '03001234567',
    '0300 1234567',
    '+923001234567',
    '300-1234567',
    '00923001234567',
    '92300',
  ])('finds the phone typed as %s', (term) => {
    expect(matches(row, term)).toBe(true);
  });

  it.each(['bilal', '9999999', '2000'])('does not find "%s"', (term) => {
    expect(matches(row, term)).toBe(false);
  });

  it('matches everything when nothing is typed', () => {
    expect(matches(row, '  ')).toBe(true);
  });
});

describe('how a stage is shown', () => {
  it.each([
    ['to_book', 'Ready to book', 'warning'],
    ['to_fulfill', 'Booked, not sent', 'warning'],
    ['delivered', 'Delivered', 'brand'],
    ['returned', 'Returned', 'danger'],
    ['added_later_on_the_server', 'Open', 'neutral'],
  ])('names and colours %s', (stage, name, tone) => {
    expect(stageName(stage)).toBe(name);
    expect(stageTone(stage)).toBe(tone);
  });
});
