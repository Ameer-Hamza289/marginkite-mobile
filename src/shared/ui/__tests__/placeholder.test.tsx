import { render, screen } from '@testing-library/react-native';

import { LoadingState } from '@/shared/ui';

describe('loading outlines', () => {
  it('names the wait for screen readers while a list is drawn in outline', async () => {
    await render(<LoadingState label="Loading your orders" shape="list" />);

    expect(screen.getByRole('progressbar', { name: 'Loading your orders' })).toBeOnTheScreen();
  });

  it('names the wait for a page in outline too', async () => {
    await render(<LoadingState label="Loading the order" shape="page" />);

    expect(screen.getByRole('progressbar', { name: 'Loading the order' })).toBeOnTheScreen();
  });

  it('keeps the spinner for a wait with no fixed shape', async () => {
    await render(<LoadingState label="Preparing the booking" />);

    expect(screen.getByRole('progressbar', { name: 'Preparing the booking' })).toBeOnTheScreen();
  });
});
