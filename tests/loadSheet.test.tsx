import { shareAsync } from 'expo-sharing';
import { delay, HttpResponse } from 'msw';

import { act, fireEvent, openApp, screen, waitFor } from './support/app';
import { savedFiles } from './support/fileSystem';
import { button, press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, me, post, reply, server } from './support/server';

const share = jest.mocked(shareAsync);
const postex = { id: 'postex', name: 'PostEx', connected: true, caps: { loadSheet: true } };
const leopards = { ...postex, id: 'leopards', name: 'Leopards' };
const tcs = { ...postex, id: 'tcs', name: 'TCS', caps: { loadSheet: false } };

const parcels = [
  {
    tracking: 'PX-889001',
    order: '#1042',
    customer: 'Ayesha Khan',
    city: 'Lahore',
    cod: 4000,
    status: 'Unbooked',
  },
  {
    tracking: 'PX-889002',
    order: '#1041',
    customer: 'Bilal Ahmed',
    city: 'Karachi',
    cod: 0,
    status: 'Booked',
  },
];

const pdf = () => new HttpResponse(new TextEncoder().encode('%PDF-1.7 sheet'), { status: 200 });

/** The courier making load sheets, and what it was asked for. */
function sheets(answer: () => Response | Promise<Response> = pdf, courier = 'postex') {
  const sent: unknown[] = [];
  const handler = post(`/api/couriers/${courier}/load-sheet`, async ({ request }) => {
    sent.push(await request.json());
    return answer();
  });
  return { sent, handler };
}

const waiting = (list: object[]) => get('/api/ops/pickup', reply(list as never));

async function open(path: string, couriers: object[], ...handlers: Parameters<typeof server.use>) {
  savedItems.set('marginkite.session', 'tok-1');
  server.use(...handlers, get('/api/me', reply({ ...me, couriers } as never)));
  await openApp(path);
}

const parcel = (name: RegExp) => screen.findByRole('checkbox', { name });

describe('the load sheet', () => {
  beforeEach(() => share.mockClear());

  it('opens from Home and is made for every waiting parcel, then handed to the phone', async () => {
    const { sent, handler } = sheets();
    await open('/', [postex, tcs], waiting(parcels), handler);

    await press('Load sheet for the rider');
    expect(await parcel(/#1042 · Ayesha Khan.*Lahore.*Rs 4,000/)).toBeChecked();
    expect(await parcel(/#1041 · Bilal Ahmed.*Paid/)).toBeChecked();
    await press('Make load sheet for 2 parcels');

    expect(await screen.findByText('PostEx load sheet ready for 2 parcels')).toBeOnTheScreen();
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const address = share.mock.calls[0]?.[0] ?? '';
    expect(address).toMatch(/load-sheet-postex-\d{4}-\d\d-\d\d\.pdf$/);
    expect(new TextDecoder().decode(savedFiles.get(address))).toBe('%PDF-1.7 sheet');
    expect(sent).toEqual([{ tracking: ['PX-889001', 'PX-889002'] }]);
  });

  it('leaves out what is unticked', async () => {
    const { sent, handler } = sheets();
    await open('/load-sheet', [postex], waiting(parcels), handler);

    await fireEvent.press(await parcel(/#1042/));
    expect(await parcel(/#1042/)).not.toBeChecked();
    await press('Make load sheet for 1 parcel');

    await waitFor(() => expect(sent).toEqual([{ tracking: ['PX-889002'] }]));
  });

  it('cannot be made without a parcel', async () => {
    await open('/load-sheet', [postex], waiting(parcels.slice(0, 1)));

    await fireEvent.press(await parcel(/#1042/));

    expect(await button('Tick a parcel first')).toBeDisabled();
  });

  it('is not made for more parcels than the server puts on one', async () => {
    const many = Array.from({ length: 201 }, (_, index) => ({
      ...parcels[0],
      tracking: `PX-${100000 + index}`,
      order: `#${index}`,
    }));
    await open('/load-sheet', [postex], waiting(many));

    expect(await button('Make load sheet for 201 parcels')).toBeDisabled();
    expect(screen.getByText(/takes 200 parcels/)).toBeOnTheScreen();
    await fireEvent.press(await parcel(/^#0 /));
    expect(await button('Make load sheet for 200 parcels')).toBeEnabled();
  });

  it('is for the courier that is chosen', async () => {
    const { sent, handler } = sheets(pdf, 'leopards');
    const list = get('/api/ops/pickup', ({ request }) => {
      const courier = new URL(request.url).searchParams.get('courier');
      const tracking = courier === 'leopards' ? 'LE-77001' : 'PX-889001';
      return HttpResponse.json([{ ...parcels[0], tracking }]);
    });
    await open('/load-sheet', [postex, leopards, tcs], list, handler);
    expect(await parcel(/PX-889001/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'TCS' })).not.toBeOnTheScreen();

    await press('Leopards');
    expect(await parcel(/LE-77001/)).toBeOnTheScreen();
    await press('Make load sheet for 1 parcel');

    await waitFor(() => expect(sent).toEqual([{ tracking: ['LE-77001'] }]));
  });

  it.each([
    ['no courier makes them', [tcs]],
    ['its courier is not connected', [{ ...postex, connected: false }]],
  ])('is not offered when %s', async (_, couriers) => {
    await open('/', couriers);
    expect(await screen.findByRole('button', { name: 'To confirm: 4' })).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: 'Load sheet for the rider' }),
    ).not.toBeOnTheScreen();
  });

  it('says so when no parcel is waiting', async () => {
    await open('/load-sheet', [postex], waiting([]));

    expect(await screen.findByText(/No parcels are waiting for the PostEx/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Make load sheet/ })).not.toBeOnTheScreen();
  });

  it('can be tried again when the parcels cannot be read', async () => {
    let isUp = false;
    const down = reply({ error: 'PostEx is not answering' }, 500);
    const list = get('/api/ops/pickup', () => (isUp ? HttpResponse.json(parcels) : down()));
    await open('/load-sheet', [postex], list);
    expect(await screen.findByText('PostEx is not answering')).toBeOnTheScreen();

    isUp = true;
    await press('Try again');

    expect(await parcel(/#1042/)).toBeOnTheScreen();
  });

  it('may have been made when the answer went wrong, and says so', async () => {
    const { handler } = sheets(reply({ error: 'PostEx load sheet failed: timeout' }, 500));
    await open('/load-sheet', [postex], waiting(parcels), handler);

    await press('Make load sheet for 2 parcels');

    expect(
      await screen.findByText(/failed: timeout\. .*may still have been made/),
    ).toBeOnTheScreen();
    expect(share).not.toHaveBeenCalled();
  });

  it('was certainly not made when it was refused', async () => {
    const { handler } = sheets(reply({ error: 'Pick at least one parcel' }, 400));
    await open('/load-sheet', [postex], waiting(parcels), handler);

    await press('Make load sheet for 2 parcels');

    expect(await screen.findByText('Pick at least one parcel')).toBeOnTheScreen();
  });

  it('is made once when pressed twice', async () => {
    const { sent, handler } = sheets(async () => {
      await delay(50);
      return pdf();
    });
    await open('/load-sheet', [postex], waiting(parcels), handler);
    const make = await button('Make load sheet for 2 parcels');

    await fireEvent.press(make);
    await fireEvent.press(make);

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(sent).toHaveLength(1);
  });

  it('can be opened again without making another', async () => {
    share.mockRejectedValueOnce(new Error('No activity'));
    const { sent, handler } = sheets();
    await open('/load-sheet', [postex], waiting(parcels), handler);
    await press('Make load sheet for 2 parcels');
    expect(await screen.findByText('This phone could not open the load sheet.')).toBeOnTheScreen();

    await press('Print or share load sheet');

    await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
    expect(sent).toHaveLength(1);
  });

  it('does not pop up once its page was left', async () => {
    let send = () => {};
    const sent = new Promise<void>((resolve) => (send = resolve));
    const slow = sheets(async () => {
      await sent;
      return pdf();
    });
    await open('/load-sheet', [postex], waiting(parcels), slow.handler);
    await press('Make load sheet for 2 parcels');
    await waitFor(() => expect(slow.sent).toHaveLength(1));

    await press('Back');
    send();
    await act(() => jest.advanceTimersByTimeAsync(500));

    expect(share).not.toHaveBeenCalled();
    expect(savedFiles.size).toBe(0);
  });
});
