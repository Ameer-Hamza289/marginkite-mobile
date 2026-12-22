import { fireEvent, screen, waitFor } from './support/app';
import {
  action,
  answerQuestions,
  newOrder,
  open,
  press,
  service,
  store,
  wrongCod,
} from './support/orderActions';

const thin = {
  ...newOrder,
  address: { ok: false, level: 'bad', reasons: ['No house or street number'] },
};
const type = async (label: string, text: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), text);

describe('fixing an address', () => {
  it('says what is wrong and saves the new address', async () => {
    const save = action('address', { ok: true, check: { ok: true, reasons: [] } }, 200, newOrder);
    await open('/order/1042', thin, save.handler);
    expect(await screen.findByText('No house or street number')).toBeOnTheScreen();

    await press('Change address');
    await type('House, street, area', 'House 9, Block C, Gulberg');
    await press('Save address');

    expect(await screen.findByText('Address saved in Shopify.')).toBeOnTheScreen();
    expect(save.sent).toEqual([
      { address1: 'House 9, Block C, Gulberg', address2: '', city: 'Lahore' },
    ]);
  });

  it('says when the saved address still looks incomplete', async () => {
    const check = { ok: false, reasons: ['No street'] };
    const save = action('address', { ok: true, check }, 200, newOrder);
    await open('/order/1042/address', thin, save.handler);

    await press('Save address');

    expect(await screen.findByText(/saved.*still looks incomplete: No street/)).toBeOnTheScreen();
  });

  it.each([
    ['House, street, area', 'Hs 1', /full address/],
    ['City', ' ', /city/],
  ])('asks for a usable %s', async (label, text, problem) => {
    const save = action('address', {});
    await open('/order/1042/address', thin, save.handler);
    await type(label, text);

    await press('Save address');

    expect(await screen.findByText(problem)).toBeOnTheScreen();
    expect(save.sent).toEqual([]);
  });

  it('does not overwrite an address someone else just changed', async () => {
    const save = action('address', {});
    await open('/order/1042/address', thin, save.handler);
    await type('House, street, area', 'House 9, Block C, Gulberg');
    const address = { ...newOrder.order.address, address1: 'Flat 2, Clifton' };
    store.order = { ...thin, order: { ...newOrder.order, address } };

    await press('Save address');

    expect(await screen.findByText(/changed.*the address/)).toBeOnTheScreen();
    expect(save.sent).toEqual([]);
    // What was typed is still there to use.
    expect(screen.getByDisplayValue('House 9, Block C, Gulberg')).toBeOnTheScreen();
  });

  it('marks an address as fine', async () => {
    const fine = action('address-ok', { ok: true }, 200, newOrder);
    await open('/order/1042', thin, fine.handler);

    await press('Address is fine');

    expect(await screen.findByText('The address is marked as fine.')).toBeOnTheScreen();
    expect(fine.sent).toHaveLength(1);
  });

  it('says auto-booking may book a confirmed order once its address is fine', async () => {
    const asked = answerQuestions(false);
    const fine = action('address-ok', { ok: true });
    await open('/order/1042', { ...thin, confirmed: true }, fine.handler, service(true));

    await press('Address is fine');

    await waitFor(() => expect(asked[0]).toMatch(/Auto-booking is on/));
    expect(fine.sent).toEqual([]);
  });

  it('is not offered once the order is booked', async () => {
    await open('/order/1042/address', wrongCod);

    expect(await screen.findByText(/address can no longer be changed/)).toBeOnTheScreen();
  });
});
