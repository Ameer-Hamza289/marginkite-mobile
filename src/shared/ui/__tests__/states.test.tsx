import { fireEvent, render, screen } from '@testing-library/react-native';

import { EmptyState, ErrorState, LoadingState, OfflineBanner } from '@/shared/ui';

describe('screen states', () => {
  it('says what is loading', async () => {
    await render(<LoadingState label="Loading orders" />);

    expect(screen.getByRole('progressbar', { name: 'Loading orders' })).toBeOnTheScreen();
  });

  it('explains an empty screen', async () => {
    await render(<EmptyState title="No orders" message="New orders appear here." />);

    expect(screen.getByRole('header', { name: 'No orders' })).toBeOnTheScreen();
    expect(screen.getByText('New orders appear here.')).toBeOnTheScreen();
  });

  it('shows what failed and lets the person try again', async () => {
    const onRetry = jest.fn();
    await render(<ErrorState message="The server did not answer." onRetry={onRetry} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/The server did not answer\./);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('names what could not be done', async () => {
    await render(
      <ErrorState
        title="Could not load your orders"
        message="Could not reach MarginKite. Check your connection."
        onRetry={jest.fn()}
      />,
    );

    expect(screen.getByRole('header', { name: 'Could not load your orders' })).toBeOnTheScreen();
  });

  it('falls back to a plain title when nothing more is known', async () => {
    await render(<ErrorState message="MarginKite had a problem." onRetry={jest.fn()} />);

    expect(screen.getByRole('header', { name: 'Something went wrong' })).toBeOnTheScreen();
  });

  it('says how old the data is when offline', async () => {
    await render(<OfflineBanner lastUpdated="10:42" />);

    expect(screen.getByRole('alert')).toHaveTextContent('Offline. Showing data from 10:42.');
  });

  it('still says it is offline when nothing was ever loaded', async () => {
    await render(<OfflineBanner />);

    expect(screen.getByRole('alert')).toHaveTextContent('Offline.');
  });
});
