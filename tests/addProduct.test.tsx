import { HttpResponse } from 'msw';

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
async function openForm(answer = () => HttpResponse.json({ id: 'gid://9', title: 'Pearl Ring' })) {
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
      { uri: 'file://wide.heic', width: 4000, height: 3000 },
      { uri: 'file://small.png', width: 800, height: 900 },
    ];
    const { sent } = await openForm();
    await fillIn();
    await press('Choose photos');
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove photo 2' }));
    expect(screen.queryByLabelText('Photo 2')).toBeNull();
    expect(photos.resized).toEqual([{ width: 2000, height: null }]);

    await press('Add as a draft');
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]!.body.media).toEqual([
      { base64: 'data of file://wide.heic', mimeType: 'image/jpeg', filename: 'photo-1.jpg' },
    ]);
  });

  it('stop at eight', async () => {
    photos.toPick = Array.from({ length: 9 }, (_, index) => ({
      uri: `file://${index}.jpg`,
      width: 100,
      height: 100,
    }));
    await openForm();
    await press('Choose photos');
    expect(await screen.findByLabelText('Photo 8')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Photo 9')).toBeNull();
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeDisabled();
  });

  it('can be taken, unless the camera is not allowed', async () => {
    photos.toPick = [{ uri: 'file://taken.jpg', width: 100, height: 100 }];
    photos.isCameraAllowed = false;
    await openForm();
    await press('Take a photo');
    expect(await screen.findByText(/may not use the camera/)).toBeOnTheScreen();
    photos.isCameraAllowed = true;
    await press('Take a photo');
    expect(await screen.findByLabelText('Photo 1')).toBeOnTheScreen();
  });

  it('say so when one cannot be read, and change nothing when none is picked', async () => {
    await openForm();
    await press('Choose photos');
    photos.toPick = [{ uri: 'broken', width: 100, height: 100 }];
    await press('Choose photos');
    expect(await screen.findByText(/could not be used/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Photo 1')).toBeNull();
  });
});

it('keeps what is typed when it is refused', async () => {
  const { sent } = await openForm(() =>
    HttpResponse.json({ error: 'A title is required' }, { status: 400 }),
  );
  await fillIn();
  await press('Add as a draft');
  expect(await screen.findByText('A title is required')).toBeOnTheScreen();
  await press('Add as a draft');
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]!.id).not.toBe(sent[0]!.id);
});

it('says where to look when it may have been added, and tries again as the same product', async () => {
  const { sent } = await openForm(() => HttpResponse.json({}, { status: 500 }));
  await fillIn();
  await press('Add as a draft');
  expect(await screen.findByText(/Look for it in the list of products/)).toBeOnTheScreen();
  await press('Add as a draft');
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]!.id).toBe(sent[0]!.id);
});
