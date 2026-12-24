import { fireEvent, render, screen } from '@testing-library/react-native';

import { Avatar, ProductPicture } from '@/shared/ui';

const hidden = { includeHiddenElements: true };
const picture = () => screen.queryByTestId('product-picture', hidden);

describe('ProductPicture', () => {
  it.each([
    ['https://cdn.shopify.com/watch.jpg', 'https://cdn.shopify.com/watch.jpg?width=168'],
    ['https://cdn.shopify.com/watch.jpg?v=12', 'https://cdn.shopify.com/watch.jpg?v=12&width=168'],
  ])('shows a small copy of the photo %s', async (url, uri) => {
    await render(<ProductPicture url={url} />);

    expect(picture()).toHaveProp('source', { uri });
  });

  it.each([null, undefined, '', 'http://example.com/watch.jpg', 'file:///data/secret.png'])(
    'loads nothing from %s',
    async (url) => {
      await render(<ProductPicture url={url} />);

      expect(picture()).toBeNull();
    },
  );

  it('falls back when a photo cannot be loaded, and still shows another one', async () => {
    await render(<ProductPicture url="https://cdn.shopify.com/gone.jpg" />);
    await fireEvent(picture()!, 'error');
    expect(picture()).toBeNull();

    await screen.rerender(<ProductPicture url="https://cdn.shopify.com/watch.jpg" />);
    expect(picture()).not.toBeNull();
  });
});

describe('Avatar', () => {
  it.each([
    ['Ayesha Khan', 'AK'],
    ['sana', 'S'],
    ['  Bilal  Ahmed Raza ', 'BR'],
    ['𝒜li Khan', '𝒜K'],
  ])('shows the first letters of "%s", hidden from screen readers', async (name, letters) => {
    await render(<Avatar name={name} />);

    expect(screen.getByText(letters, hidden)).toBeOnTheScreen();
    expect(screen.queryByText(letters)).toBeNull();
  });

  it('copes with an empty name', async () => {
    await render(<Avatar name="" />);

    expect(screen.toJSON()).not.toBeNull();
  });
});
