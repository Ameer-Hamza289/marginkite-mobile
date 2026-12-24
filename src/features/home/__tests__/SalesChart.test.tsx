import { render, screen } from '@testing-library/react-native';

import { SalesChart } from '../SalesChart';

const days = [
  { label: '2026-01-01', revenue: 1000 },
  { label: '2026-01-02', revenue: 0 },
  { label: '2026-01-03', revenue: 4000 },
  // A day of refunds only.
  { label: '2026-01-04', revenue: -500 },
];

describe('SalesChart', () => {
  it('says its best day in words, and where it starts and ends', async () => {
    await render(<SalesChart days={days} currency="PKR" />);

    expect(screen.getByLabelText('Revenue by day. Best day: Jan 3, Rs 4,000')).toBeOnTheScreen();
    expect(screen.getByText('Jan 1')).toBeOnTheScreen();
    expect(screen.getByText('Jan 4')).toBeOnTheScreen();
  });

  it('draws each day in proportion, and never below the line', async () => {
    await render(<SalesChart days={days} currency="PKR" />);

    const heights = [24, 2, 96, 2];
    for (const [index, height] of heights.entries()) {
      expect(screen.getByTestId(`sales-day-${days[index]!.label}`)).toHaveStyle({ height });
    }
  });

  it.each([
    ['no days', []],
    ['no sales', [{ label: '2026-01-01', revenue: 0 }]],
  ])('draws nothing with %s', async (_case, none) => {
    await render(<SalesChart days={none} currency="PKR" />);

    expect(screen.toJSON()).toBeNull();
  });
});
