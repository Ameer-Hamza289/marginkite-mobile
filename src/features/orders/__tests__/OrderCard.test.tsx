import { render, screen } from '@testing-library/react-native';

import { OrderCard } from '../OrderCard';
import type { OrderRow } from '../schemas';

const order: OrderRow = {
  gid: 'gid://shopify/Order/1042',
  name: '#1042',
  createdAt: '2026-01-15T09:00:00Z',
  customer: 'Ayesha Khan',
  city: 'Lahore',
  phone: '+923001234567',
  total: 4500,
  outstanding: 4500,
  payment: 'COD',
  items: '1× Pearl Watch',
  stage: 'to_confirm',
  flags: [{ tone: 'bad', text: 'Auto-booking failed' }],
};

const show = (row: OrderRow = order) =>
  render(<OrderCard order={row} currency="PKR" timezone="Asia/Karachi" onOpen={jest.fn()} />);

describe('OrderCard', () => {
  it('says who, how much, the stage and when, before the items', async () => {
    await show();

    expect(
      screen.getByRole('button', {
        name: /^Order #1042, Ayesha Khan, Lahore, Rs 4,500, COD, To confirm, placed Jan 15, .+, Auto-booking failed, 1× Pearl Watch$/,
      }),
    ).toBeOnTheScreen();
  });

  it('keeps long names, places and items from taking over the row, and still says them all', async () => {
    const customer = 'Muhammad Abdullah Rehman Siddiqui Chaudhry Khan';
    const city = 'Dera Ghazi Khan, Tehsil Taunsa Sharif';
    const items = '2× Pearl Watch (Rose gold), 1× Leather Strap (Brown, large), 3× Gift Box';
    await show({ ...order, customer, city, items });

    expect(screen.getByText(customer)).toHaveProp('numberOfLines', 2);
    expect(screen.getByText(`#1042 · ${city}`)).toHaveProp('numberOfLines', 1);
    expect(screen.getByText(items)).toHaveProp('numberOfLines', 2);
    const spoken = screen.getByRole('button').props.accessibilityLabel as string;
    for (const words of [customer, city, items]) expect(spoken).toContain(words);
  });
});
