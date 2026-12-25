import { HttpResponse } from 'msw';
import { Linking } from 'react-native';

import { fireEvent, openApp, screen, waitFor } from './support/app';
import { photos } from './support/photos';
import { press } from './support/orderActions';
import { savedItems } from './support/secureStore';
import { get, me, post, reply, server } from './support/server';

const old = {
  numericId: '7',
  title: 'Old Ring',
  status: 'ACTIVE',
  totalInventory: 3,
  tracksInventory: true,
  image: null,
  variants: [{ price: 2500, sku: 'OR-1' }],
};
type Sent = { body: Record<string, unknown>; id: string | null };

/** Opens the form. What is sent is kept, and answered with `answer`. */
async function openForm(
  answer: () => Response | Promise<Response> = () =>
    HttpResponse.json({ id: 'gid://9', title: 'Pearl Ring' }),
) {
  const sent: Sent[] = [];
  savedItems.set('marginkite.session', 'tok-1');
  server.use(
    get('/api/me', reply(me)),
    get('/api/products', reply([old])),
    post('/api/products/full', async ({ request }) => {
      const body = (await request.json()) as Sent['body'];
      sent.push({ body, id: request.headers.get('Idempotency-Key') });
      return answer();
    }),
  );
  const app = await openApp('/products');
  await press('Add product');
  await screen.findByLabelText('Name');
  return { sent, app };
}
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);
async function fillIn() {
  await type('Name', 'Pearl Ring');
  await type('Price (PKR)', '2500');
}

beforeEach(() => photos.reset());
afterEach(() => jest.restoreAllMocks());

it('adds a draft and goes back to the list', async () => {
  const { sent, app } = await openForm();
  await fillIn();
  await type('How many you have', '12');
  await press('Add as a draft');
  await waitFor(() => expect(app.getPathname()).toBe('/products'));
  expect(sent).toHaveLength(1);
  expect(sent[0]!.body).toMatchObject({
    title: 'Pearl Ring',
    status: 'DRAFT',
    variants: [{ price: 2500, stock: 12 }],
  });
});

it('says on the button that customers will see it', async () => {
  const { sent } = await openForm();
  await fillIn();
  await fireEvent(screen.getByLabelText('Publish it now'), 'valueChange', true);
  await press('Add and publish');
  await waitFor(() => expect(sent[0]?.body).toMatchObject({ status: 'ACTIVE' }));
});

it('sends nothing while something is wrong, and marks it', async () => {
  const { sent } = await openForm();
  await type('SKU (optional)', 'or-1');
  await press('Add as a draft');
  expect(screen.getByText('Enter a name, such as Pearl Ring')).toBeOnTheScreen();
  expect(screen.getByText('Old Ring has this SKU already')).toBeOnTheScreen();
  expect(screen.getByText('Not added yet. Correct what is marked.')).toBeOnTheScreen();
  expect(sent).toEqual([]);
});

it('asks for the stock of each size once sizes are typed', async () => {
  const { sent } = await openForm();
  await fillIn();
  await press('Add an option');
  await type('Option 1', 'Size');
  await type('Choices of option 1, with commas between', 'S, M');
  await type('How many you have, M', '5');
  await press('Add as a draft');
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]!.body.variants).toMatchObject([
    { values: ['S'], stock: 0 },
    { values: ['M'], stock: 5 },
  ]);
});

describe('photos', () => {
  it('are made smaller, can be removed, and are sent', async () => {
    photos.toPick = [
      { uri: 'file://photo.heic', mimeType: 'image/heic' },
      { uri: 'file://extra.jpg', mimeType: 'image/jpeg' },
      { uri: 'file://cut-out.png', mimeType: 'image/png' },
    ];
    const { sent } = await openForm();
    await fillIn();
    await press('Choose photos');
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove photo 2' }));
    expect(screen.queryByLabelText('Photo 3')).toBeNull();
    expect(photos.asked).toMatchObject([{ mediaTypes: ['images'], selectionLimit: 8 }]);
    const limits = { maxWidth: 2000, maxHeight: 2000 };
    expect(photos.prepared).toEqual([
      { ...limits, format: 'jpeg' },
      { ...limits, format: 'jpeg' },
      // It can be see-through, which a JPEG cannot.
      { ...limits, format: 'png' },
    ]);

    await press('Add as a draft');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.body.media).toEqual([
      { base64: 'data of file://photo.heic', mimeType: 'image/jpeg', filename: 'photo-1.jpg' },
      { base64: 'data of file://cut-out.png', mimeType: 'image/png', filename: 'photo-2.png' },
    ]);
  });

  it('hold the product back until they are ready', async () => {
    let ready = () => {};
    photos.until = new Promise((resolve) => (ready = resolve));
    photos.toPick = [{ uri: 'file://1.jpg' }];
    await openForm();
    await fillIn();
    await press('Choose photos');
    expect(await screen.findByRole('button', { name: 'Preparing photos' })).toBeDisabled();
    ready();
    expect(await screen.findByRole('button', { name: 'Add as a draft' })).toBeEnabled();
    expect(screen.getByLabelText('Photo 1')).toBeOnTheScreen();
  });

  it('stop at eight', async () => {
    photos.toPick = Array.from({ length: 9 }, (_, index) => ({ uri: `file://${index}.jpg` }));
    await openForm();
    await press('Choose photos');
    expect(await screen.findByLabelText('Photo 8')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Photo 9')).toBeNull();
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeDisabled();
  });

  it('can be taken, unless the camera is not allowed', async () => {
    photos.toPick = [{ uri: 'file://taken.jpg' }];
    photos.camera = { granted: false, canAskAgain: true };
    await openForm();
    await press('Take a photo');
    expect(await screen.findByText(/may not use the camera/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Open phone settings' })).toBeNull();
    photos.camera = { granted: true, canAskAgain: true };
    await press('Take a photo');
    expect(await screen.findByLabelText('Photo 1')).toBeOnTheScreen();
  });

  it('lead to the settings of the phone once the camera was refused for good', async () => {
    photos.camera = { granted: false, canAskAgain: false };
    const opened = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await openForm();
    await press('Take a photo');
    await press('Open phone settings');
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('are kept when another one cannot be read, which is said', async () => {
    photos.toPick = [{ uri: 'broken' }, { uri: 'file://good.jpg' }];
    await openForm();
    await press('Choose photos');
    expect(await screen.findByText(/One photo could not be used/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Photo 1')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Photo 2')).toBeNull();
  });

  it('change nothing when none is picked', async () => {
    await openForm();
    await press('Choose photos');
    await waitFor(() => expect(photos.asked).toHaveLength(1));
    expect(await screen.findByRole('button', { name: 'Choose photos' })).toBeEnabled();
    expect(screen.queryByLabelText('Photo 1')).toBeNull();
    expect(screen.queryByText(/could not be used/)).toBeNull();
  });
});

it('cannot be changed while it is being sent', async () => {
  let finish = () => {};
  const held = new Promise<void>((resolve) => (finish = resolve));
  const { app } = await openForm(async () => {
    await held;
    return HttpResponse.json({ id: 'gid://9', title: 'Pearl Ring' });
  });
  await fillIn();
  await press('Add as a draft');
  await waitFor(() => expect(screen.getByLabelText('Name')).toHaveProp('editable', false));
  expect(screen.getByLabelText('How many you have')).toHaveProp('editable', false);
  expect(screen.getByRole('button', { name: 'Add an option' })).toBeDisabled();
  finish();
  await waitFor(() => expect(app.getPathname()).toBe('/products'));
});

it('keeps what is typed when it is refused', async () => {
  const { sent } = await openForm(() =>
    HttpResponse.json({ error: 'A title is required' }, { status: 400 }),
  );
  await fillIn();
  await press('Add as a draft');
  expect(await screen.findByText('A title is required')).toBeOnTheScreen();
  expect(screen.getByLabelText('Name')).toHaveProp('value', 'Pearl Ring');
  await press('Add as a draft');
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]!.body).toEqual(sent[0]!.body);
  expect(sent[1]!.id).not.toBe(sent[0]!.id);
});

describe('when it may have been added', () => {
  const failed = () => HttpResponse.json({}, { status: 500 });

  it('says where to look, and sends the same request id again', async () => {
    const { sent } = await openForm(failed);
    await fillIn();
    await press('Add as a draft');
    expect(await screen.findByText(/Look for it in the list of products/)).toBeOnTheScreen();
    await press('Add as a draft');
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]!.id).toBe(sent[0]!.id);
  });

  it('says so when the list, read again, has it', async () => {
    await openForm(() => {
      server.use(get('/api/products', reply([{ ...old, numericId: '9', title: 'Pearl Ring' }])));
      return failed();
    });
    await fillIn();
    await press('Add as a draft');
    expect(await screen.findByText(/with this name is in your list/)).toBeOnTheScreen();
  });
});
