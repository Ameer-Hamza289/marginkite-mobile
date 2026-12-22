import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Screen } from '@/shared/ui';

describe('Screen', () => {
  it('announces its title as a heading and shows its content', async () => {
    await render(
      <Screen title="Orders">
        <Text>content</Text>
      </Screen>,
    );

    expect(screen.getByRole('header', { name: 'Orders' })).toBeOnTheScreen();
    expect(screen.getByTestId('screen-title-orders')).toBeOnTheScreen();
    expect(screen.getByText('content')).toBeOnTheScreen();
  });
});
