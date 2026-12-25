import { Linking } from 'react-native';
import { shareAsync } from 'expo-sharing';
import { delay, HttpResponse } from 'msw';

import { act, fireEvent, screen, waitFor } from './support/app';
import { booked, toBook } from './support/booking';
import { fileSystemMock, savedFiles } from './support/fileSystem';
import { action, answerQuestions, button, open, press } from './support/orderActions';
import { get, order, orderList, post, reply } from './support/server';

const share = jest.mocked(shareAsync);
const label = 'Print or share label';
const withParcel = { ...booked, courier: 'postex', tracking: 'PX-889001', labelUrl: null };
const pdf = () =>
  new HttpResponse(new TextEncoder().encode('%PDF-1.7 label'), {
    headers: { 'Content-Type': 'application/pdf' },
  });

/** The server's label for a parcel, and which parcels were asked for. */
function labels(answer: () => Response | Promise<Response> = pdf, courier = 'postex') {
  const asked: (string | null)[] = [];
  const handler = get(`/api/couriers/${courier}/label`, ({ request }) => {
    asked.push(new URL(request.url).searchParams.get('tracking'));
    return answer();
  });
  return { asked, handler };
}

/** Labels that only arrive once `send` is called. */
function slowLabels() {
  let send = () => {};
  const sent = new Promise<void>((resolve) => (send = resolve));
  const answer = async () => {
    await sent;
    return pdf();
  };
  return { ...labels(answer), send: () => send() };
}

describe('the label of a parcel', () => {
  beforeEach(() => share.mockClear());

  it('is fetched and handed to the phone to print or share', async () => {
    const { asked, handler } = labels();
    await open('/order/1042', withParcel, handler);

    await press(label);

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const [address, options] = share.mock.calls[0] ?? [];
    expect(address).toMatch(/label-PX-889001\.pdf$/);
    expect(options).toEqual({ mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
    expect(new TextDecoder().decode(savedFiles.get(address ?? ''))).toBe('%PDF-1.7 label');
    expect(asked).toEqual(['PX-889001']);
  });

  it('comes from TCS for a TCS parcel', async () => {
    const { asked, handler } = labels(pdf, 'tcs');
    await open('/order/1042', { ...withParcel, courier: 'tcs', tracking: 'TCS-77001' }, handler);

    await press(label);

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(asked).toEqual(['TCS-77001']);
  });

  it('opens as a page where the courier only gave a link', async () => {
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    const labelUrl = 'https://leopards.example/slip/1';
    await open('/order/1042', { ...withParcel, courier: 'leopards', labelUrl });

    await press(label);

    expect(openUrl).toHaveBeenCalledWith(labelUrl);
    expect(share).not.toHaveBeenCalled();
  });

  it.each([
    ['nothing is booked', toBook],
    ['the courier gave none', { ...withParcel, courier: 'leopards' }],
    ['its link is not a safe one', { ...withParcel, courier: 'leopards', labelUrl: 'http://x.pk' }],
    ['the parcel was delivered', { ...withParcel, stage: 'delivered' }],
  ])('is not offered when %s', async (_, detail) => {
    await open('/order/1042', detail);
    expect(await screen.findByText('Parcel')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: label })).not.toBeOnTheScreen();
  });

  it('says when the courier has no label yet, and can be tried again', async () => {
    let isReady = false;
    const refused = reply({ error: 'TCS label: not available' }, 500);
    const { handler } = labels(() => (isReady ? pdf() : refused()));
    await open('/order/1042', withParcel, handler);

    await press(label);

    expect(
      await screen.findByText('MarginKite had a problem. Try again shortly.'),
    ).toBeOnTheScreen();
    expect(share).not.toHaveBeenCalled();
    isReady = true;
    await press(label);
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(screen.queryByText('TCS label: not available')).not.toBeOnTheScreen(),
    );
  });

  it('shares nothing that is not a label', async () => {
    const { handler } = labels(() => new HttpResponse('<html>Sorry</html>', { status: 200 }));
    await open('/order/1042', withParcel, handler);

    await press(label);

    expect(await screen.findByText(/could not be read as a PDF/)).toBeOnTheScreen();
    expect(share).not.toHaveBeenCalled();
  });

  it('says so when the phone cannot share it', async () => {
    share.mockRejectedValueOnce(new Error('No activity'));
    await open('/order/1042', withParcel, labels().handler);

    await press(label);

    expect(await screen.findByText('This phone could not open the label.')).toBeOnTheScreen();
  });

  it('is fetched once when pressed twice', async () => {
    const { asked, handler } = labels(async () => {
      await delay(50);
      return pdf();
    });
    await open('/order/1042', withParcel, handler);
    const labelButton = await button(label);

    await fireEvent.press(labelButton);
    await fireEvent.press(labelButton);

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(asked).toHaveLength(1);
  });

  it.each([
    ['its order was left', 'Back'],
    ['a form was opened over its order', 'Cancel order'],
  ])('does not pop up once %s', async (_, way) => {
    const slow = slowLabels();
    await open('/order/1042', withParcel, slow.handler);
    await press(label);
    await waitFor(() => expect(slow.asked).toHaveLength(1));

    await press(way);
    slow.send();
    await act(() => jest.advanceTimersByTimeAsync(500));

    expect(share).not.toHaveBeenCalled();
    expect(savedFiles.size).toBe(0);
  });

  it('of another order can be fetched while the first is still on its way', async () => {
    const slow = slowLabels();
    const other = { ...withParcel, tracking: 'PX-889002' };
    const read = get('/api/ops/orders/1041', reply(other));
    const second = { ...order, gid: 'gid://shopify/Order/1041', name: '#1041' };
    const list = get('/api/ops/orders', reply({ ...orderList, rows: [order, second] }));
    await open('/orders', withParcel, slow.handler, read, list);
    await press(/^Order #1042/);
    await press(label);
    await waitFor(() => expect(slow.asked).toHaveLength(1));
    await press('Back');

    await press(/^Order #1041/);
    await press(label);

    await waitFor(() => expect(slow.asked).toEqual(['PX-889001', 'PX-889002']));
    slow.send();
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(share.mock.calls[0]?.[0]).toMatch(/label-PX-889002\.pdf$/);
  });

  it('opens the login when the session has ended', async () => {
    const { handler } = labels(reply({ error: 'Log in' }, 401));
    await open('/order/1042', withParcel, handler, post('/auth/logout', reply({ ok: true })));

    await press(label);

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
  });

  it('is offered right after booking', async () => {
    answerQuestions(true);
    const bookReply = { tracking: 'PX-889001', courierName: 'PostEx', fulfilled: true };
    await open('/order/1042/book', toBook, action('book', bookReply, 200, withParcel).handler);

    await press('Book with PostEx');

    expect(await button(label)).toBeOnTheScreen();
  });

  it('leaves the phone at logging out, as it has the address of a customer', async () => {
    await open(
      '/order/1042',
      withParcel,
      labels().handler,
      post('/auth/logout', reply({ ok: true })),
    );
    await press(label);
    await waitFor(() => expect(savedFiles.size).toBe(1));
    await fireEvent.press(await button('Back'));
    await fireEvent.press(await screen.findByTestId('tab-account'));
    answerQuestions(true);

    await press('Log out');

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeOnTheScreen();
    expect(savedFiles.size).toBe(0);
  });

  it('of last time is gone once the app starts again', async () => {
    const folder = new fileSystemMock.Directory(fileSystemMock.Paths.cache, 'shared');
    folder.create();
    await new fileSystemMock.File(folder, 'label-PX-1.pdf').write(new Uint8Array([1]));

    await open('/order/1042', withParcel);

    expect(await button(label)).toBeOnTheScreen();
    expect(savedFiles.size).toBe(0);
  });
});
